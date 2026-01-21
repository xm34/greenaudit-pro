import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { idf_content, weather_file_url, weather_file_uri } = body || {};

    if (!idf_content) {
      return Response.json({ success: false, error: 'idf_content is required' }, { status: 400 });
    }

    // Create an actual File for IDF (UploadFile expects a file, not a plain dict)
    const idfFile = new File([idf_content], 'model.idf', { type: 'application/octet-stream' });
    const idfUpload = await base44.asServiceRole.integrations.Core.UploadFile({ file: idfFile });
    const idfDownloadUrl = idfUpload.file_url;

    // Resolve EPW source (uploaded private -> signed URL; provided URL; or default)
    let epwUrl = null;
    if (weather_file_uri) {
      const { signed_url } = await base44.asServiceRole.integrations.Core.CreateFileSignedUrl({
        file_uri: weather_file_uri,
        expires_in: 7200
      });
      epwUrl = signed_url;
    } else if (weather_file_url) {
      epwUrl = weather_file_url;
    } else {
      epwUrl = 'https://energyplus-weather.s3.amazonaws.com/north_and_central_america_wmo_region_4/USA/IL/USA_IL_Chicago-OHare.Intl.AP.725300_TMY3/USA_IL_Chicago-OHare.Intl.AP.725300_TMY3.epw';
    }

    // Download EPW and re-upload as a File so the user can download consistently
    const epwResponse = await fetch(epwUrl);
    if (!epwResponse.ok) {
      return Response.json({
        success: false,
        error: 'Failed to download weather file',
        details: `Could not fetch ${epwUrl}: ${epwResponse.status}`
      }, { status: 400 });
    }

    const epwBuffer = await epwResponse.arrayBuffer();
    const epwFile = new File([new Uint8Array(epwBuffer)], 'weather.epw', { type: 'application/octet-stream' });
    const epwUpload = await base44.asServiceRole.integrations.Core.UploadFile({ file: epwFile });
    const epwDownloadUrl = epwUpload.file_url;

    // Manual Pollination submission link (no API calls from backend to avoid SSL/validation issues)
    const owner = Deno.env.get('POLLINATION_OWNER');
    const project = Deno.env.get('POLLINATION_PROJECT');
    const pollinationProjectUrl = owner && project
      ? `https://app.pollination.cloud/${owner}/projects/${project}`
      : 'https://app.pollination.cloud';

    return Response.json({
      success: true,
      external_service: 'pollination',
      external_run_url: pollinationProjectUrl,
      manual_submission_required: true,
      message: 'Files prepared successfully. Please submit them to Pollination manually.',
      files: {
        idf: { url: idfDownloadUrl, filename: 'model.idf', size: idfFile.size },
        epw: { url: epwDownloadUrl, filename: 'weather.epw', size: epwFile.size }
      },
      instructions: [
        '1) Download both files (model.idf and weather.epw) using the buttons below.',
        `2) Open your Pollination project: ${pollinationProjectUrl}`,
        '3) Choose the recipe "mostalpha/run-energyplus" (or your EnergyPlus recipe).',
        '4) Start a new run and upload model.idf to the file input and weather.epw to the EPW input.',
        '5) Launch the run and monitor progress in the Pollination dashboard.'
      ],
      results: null
    });
  } catch (error) {
    console.error('runEnergyPlusSimulation error:', error);
    return Response.json({
      success: false,
      error: 'Internal server error',
      details: error.message,
      stack: error.stack
    }, { status: 500 });
  }
});