// The everyday words that make a poor lone lore key: a story says them on most pages, so the entry would come in all the time.
// Plain lowercase English, kept short on purpose (names of peoples, crafts and beasts are left out: those are what an entry is about); the small
// words that hold sentences together ("it", "will") come last.

/** Lowercase words; a lone key that is one of them fires too often (studio/lore-check.js). */
export const COMMON_WORDS = new Set(`
about above after again air all alone along always among and any arm army around ask attack away back bag band bank bed before
below best black blade blood blue board boat body book bone boots bread bridge bright bring brother build bury business buy call calling
camp captain cart castle cause cave chance change chest child children choice church city class clean cloak close cloth coast coat coin
coins cold come copper corner cost council country couple course court crew crime crowd crown dark daughter dawn day days dead deal death
debt deep desk dinner district dock door down dream dress drink drive dust ear early earth east edge empire end enemy evening event eye eyes
face fact fall family far farm farmer father fear feast feet field fight fire first fish flag flame floor flower folk food foot
force foreign forest fort forward free fresh friend front full game garden gate gift girl give glass goal goat gold good goods grain
grass great green grey ground group guard guards guest guild hair half hall hand hands harbor harbour hard harvest hat head heart heat
help high hill history hold hole home hope horse horses host hot hour house hunt hunter ice inn iron island job journey judge key king
kingdom knife knight know lady lake lamp land lane language large last laugh law leader leather left legend letter level levels library life
light lock long lord lost love low luck magic man map march mark market master meal meat medicine meet men metal middle milk mill mine
mirror money monster monsters month moon morning mother mountain mountains mouth move music name named names near neck night noble nobles
north note oak oath ocean office oil old one open orange order out outside owner page paper parents park part party passage past path pay peace
people place plague plain plan plate play poison pool poor port power prayer price prices priest prince princess prison promise property
quarter queen question quiet race rain rank ranks read red reed rest rice rich ring river road robe rock roof room rope rose rule rules run sail
sailor salt sand school sea search season secret seed sell serve shadow ship ships shop shore short shoulder shrine side sign silence silk
silver simple sister skill skin sky slave slaves sleep small smith smoke snow soldier soldiers son song soul south speak spell spirit spring
square stable stair stairs star stars station stone storm story strange stranger stream street strong student sugar summer sun supper sword table
tail tale talk tavern tax teacher temple tent test thief thing things throne tide time tongue tool top tower town trade trader travel tree
trees trial trip trouble truth turn uncle valley village voice wagon walk wall walls war ward warm watch water wave way wealth weapon weather
week well west wheel white wife wild win wind window wine winter wolf woman women wood wool word words work world wound wounded yard year
young
a an the i me my you your yours he him his she her hers it its we us our ours they them their theirs this that these those who whom whose what which
when where why how or but nor not no yes if so as than then too there here at by for from in into of off on onto over under up upon with without to
is are was were be been being am do does did done has have had having can could will would shall should may might must some much many more most each
every few other another such same own just only also even ever never soon still yet once twice today tomorrow yesterday tonight somebody someone
nobody anyone everyone everybody something anything everything very both either neither while until since because though perhaps maybe
`.trim().split(/\s+/));
