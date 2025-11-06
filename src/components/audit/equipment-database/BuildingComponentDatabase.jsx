export const buildingComponentDatabase = {
  windows: [
    {
      name: "Single Pane Clear Glass - Aluminum Frame",
      window_type: "single_pane",
      frame_material: "aluminum", 
      typical_area: 15,
      u_factor: 1.2,
      shgc: 0.75,
      vt: 0.88,
      typical_age: 30,
      condition: "fair"
    },
    {
      name: "Double Pane Low-E - Vinyl Frame",
      window_type: "double_pane",
      frame_material: "vinyl",
      typical_area: 15,
      u_factor: 0.32,
      shgc: 0.28,
      vt: 0.56,
      typical_age: 10,
      condition: "good"
    },
    {
      name: "Triple Pane Low-E Argon - Fiberglass Frame", 
      window_type: "triple_pane",
      frame_material: "fiberglass",
      typical_area: 15,
      u_factor: 0.20,
      shgc: 0.23,
      vt: 0.42,
      typical_age: 5,
      condition: "excellent"
    },
    {
      name: "Double Pane Low-E Argon - Wood Frame",
      window_type: "argon_filled",
      frame_material: "wood",
      typical_area: 20,
      u_factor: 0.28,
      shgc: 0.30,
      vt: 0.52,
      typical_age: 8,
      condition: "good"
    },
    {
      name: "Commercial Curtain Wall - Aluminum", 
      window_type: "double_pane",
      frame_material: "aluminum",
      typical_area: 50,
      u_factor: 0.45,
      shgc: 0.40,
      vt: 0.65,
      typical_age: 15,
      condition: "fair"
    }
  ],
  doors: [
    {
      name: "Solid Wood Entry Door",
      door_type: "solid_wood",
      u_factor: 0.35,
      typical_age: 15,
      weatherstripping: true,
      storm_door: false,
      condition: "good"
    },
    {
      name: "Insulated Steel Entry Door",
      door_type: "insulated_steel", 
      u_factor: 0.18,
      typical_age: 8,
      weatherstripping: true,
      storm_door: false,
      condition: "excellent"
    },
    {
      name: "Hollow Core Interior Door",
      door_type: "hollow_core",
      u_factor: 0.50,
      typical_age: 20,
      weatherstripping: false,
      storm_door: false,
      condition: "fair"
    },
    {
      name: "Commercial Glass Entry Door",
      door_type: "glass",
      u_factor: 0.60,
      typical_age: 10,
      weatherstripping: true,
      storm_door: false,
      condition: "good"
    },
    {
      name: "Sliding Glass Patio Door",
      door_type: "sliding_glass",
      u_factor: 0.35,
      typical_age: 12,
      weatherstripping: true,
      storm_door: false,
      condition: "fair"
    }
  ]
};