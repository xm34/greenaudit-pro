import { createClientFromRequest } from 'npm:@base44/sdk@0.7.1';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { file_uri } = await req.json();
        if (!file_uri) {
            return Response.json({ error: 'file_uri is required' }, { status: 400 });
        }

        // Use the service role to create a signed URL for the private file
        const { signed_url } = await base44.asServiceRole.integrations.Core.CreateFileSignedUrl({ 
            file_uri: file_uri,
            expires_in: 60 // URL is valid for 60 seconds
        });

        if (!signed_url) {
            throw new Error("Could not create a signed URL for the file.");
        }

        // Fetch the file content from the signed URL
        const fileResponse = await fetch(signed_url);
        if (!fileResponse.ok) {
            throw new Error(`Failed to fetch file content: ${fileResponse.statusText}`);
        }

        const fileContent = await fileResponse.text();
        
        // Return the file content as a plain text response
        return new Response(fileContent, {
            status: 200,
            headers: { 'Content-Type': 'text/plain' },
        });

    } catch (error) {
        console.error('Error in getPrivateFile:', error);
        return Response.json({
            error: 'Failed to retrieve private file',
            details: error.message
        }, { status: 500 });
    }
});