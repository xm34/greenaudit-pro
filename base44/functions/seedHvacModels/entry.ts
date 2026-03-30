import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

// Admin-only seeder for HVAC models with real specs and public sources
// Inserts if not already present (manufacturer + model uniqueness heuristic)
Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden: Admin access required' }, { status: 403 });

    const seed = [
      // Evaporative (Swamp) Cooler — specs from Home Depot/Sylvane product pages
      {
        name: 'MasterCool MCP44 Window Evaporative Cooler',
        category: 'hvac',
        system_type: 'evaporative_cooler',
        fuel_type: 'electricity',
        manufacturer: 'MasterCool',
        model: 'MCP44',
        capacity_btu: null, // not applicable for evaporative coolers
        tonnage_ton: null,
        efficiency_rating: 'Evaporative cooling (4000 CFM class)',
        seer: null,
        eer: null,
        cop: null,
        typical_age: 0,
        condition: 'new',
        source_url: 'https://www.homedepot.com/p/MasterCool-4000-CFM-115V-3-Speed-Slim-Profile-Window-Evaporative-Cooler-for-1600-sq-ft-MCP44/203852394'
      },

      // Split AC — Carrier Comfort 14 (24ACC4-024) from Carrier product data PDF
      {
        name: 'Carrier Comfort 14 Split AC 2 Ton (24ACC4-024)',
        category: 'hvac',
        system_type: 'split_system',
        fuel_type: 'electricity',
        manufacturer: 'Carrier',
        model: '24ACC4-024',
        capacity_btu: 24000,
        tonnage_ton: 2,
        efficiency_rating: 'Comfort 14',
        seer: 14.5,
        eer: 12.0,
        cop: null,
        typical_age: 0,
        condition: 'new',
        source_url: 'https://www.shareddocs.com/hvac/docs/1009/Public/04/24ACC4-05PD.pdf'
      },

      // Heat Pump — Trane XR14 (2 ton) from Trane site
      {
        name: 'Trane XR14 Heat Pump 2 Ton',
        category: 'hvac',
        system_type: 'heat_pump',
        fuel_type: 'electricity',
        manufacturer: 'Trane',
        model: 'XR14-2T',
        capacity_btu: 24000,
        tonnage_ton: 2,
        efficiency_rating: 'SEER2 up to 14.8 / HSPF2 up to 7.8',
        seer: 14.8,
        eer: null,
        cop: null,
        typical_age: 0,
        condition: 'new',
        source_url: 'https://www.trane.com/residential/en/products/heat-pumps/xr14/'
      },

      // Air-Cooled Chiller — Carrier AquaSnap 30RAP (example 30 tons) from Carrier product data
      {
        name: 'Carrier AquaSnap 30RAP Air-Cooled Chiller 30 Ton',
        category: 'hvac',
        system_type: 'chiller',
        fuel_type: 'electricity',
        manufacturer: 'Carrier',
        model: '30RAP-030',
        capacity_btu: 360000,
        tonnage_ton: 30,
        efficiency_rating: 'AquaSnap 30RAP',
        seer: null,
        eer: 10.5,
        cop: null,
        typical_age: 0,
        condition: 'new',
        source_url: 'https://www.shareddocs.com/hvac/docs/1005/Public/0F/30RAP-22PD.pdf'
      }
    ];

    let created = 0, skipped = 0;

    for (const item of seed) {
      const existing = await base44.asServiceRole.entities.HVACModel.filter({ manufacturer: item.manufacturer, model: item.model });
      if (Array.isArray(existing) && existing.length > 0) {
        skipped += 1;
        continue;
      }
      await base44.asServiceRole.entities.HVACModel.create(item);
      created += 1;
    }

    return Response.json({ success: true, created, skipped });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});