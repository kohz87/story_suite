// The Bag text as it was written before the Bag was grouped by person ([Carried], [Equipment > person]): copied Bag text of that layout still
// reads, and saves the same changes. The mock Bag (bag-text.helpers.js) written the old way, and the same with categories.

/** mockModel's Bag in the old layout, the reader Rav. */
export const OLD_MOCK_TEXT = [
  '[Carried]', 'Crock of salt and spices | 1 |', 'Fresh boar meat | 1 | wrapped in dock leaves', '',
  '[Carried > Leather pack | 10]', 'Brass shears and sewing roll | 1 |', 'Children\'s wool cowls | 2 | for the Mire orphans', '',
  '[Carried > Leather pack > Food]', 'Oatcake rations | 4 |', '',
  '[Equipment > Rav]', 'Coarse dockworker woolens | 1 | worn', 'Horn-nocked yew bow | 1 | on the back', 'Skinning knife | 1 | belt', '',
  '[Equipment > Ys | 30]', 'Herb satchel | 1 | her own', '',
  '[Equipment > Ys > Brown mare | 120]', 'Saddlebags | 1 |', 'Steel hunting arrows | 20 | in the saddle quiver', '',
  '[Assets > Bluewatch cottage]', 'Spare bowstrings | 3 |', 'Winter cloak | 1 | on the peg', '',
  '[Assets > North-Mire stable > Grey mule | 50]', 'Fishing net | 1 |',
].join('\n');

/** richModel's Bag in the old layout, the reader Rav. */
export const OLD_RICH_TEXT = [
  '[Carried > Gear]', 'Field arrows | 13 |', '',
  '[Carried > Supplies]', 'Crock of salt and spices | 1 |', 'Fresh boar meat | 1 | wrapped in dock leaves', '',
  '[Carried > Leather pack | 10]', '',
  '[Carried > Leather pack > Goods]', 'Brass shears and sewing roll | 1 |', '',
  '[Equipment > Rav]', 'Horn-nocked yew bow | 1 | on the back', '',
  '[Equipment > Ys | 30]', 'Herb satchel | 1 | lent for the trip', '',
  '[Assets > North-Mire inn > Goods]', 'Spare bowstrings | 3 | with the innkeeper',
].join('\n');
