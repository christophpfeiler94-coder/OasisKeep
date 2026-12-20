// Albedo and tangent-space material slices share a layout. Keep these
// indices stable across the mesh builder, the shader and the inspection tools.
export const stock=Object.freeze({
  oak:0,heart:1,pine:2,hide:3,iron:4,brass:5,end:6,hemp:7
});
export const stockCount=Object.keys(stock).length;
