/* NPC State identity: the words that call someone a child or a teen, in English, Russian, Chinese, Japanese and Korean. */

const ENGLISH = String.raw`\b(?:(?:man-?|school-?)?child(?:ren|like|ish|hood)?|kids?|kiddo|[\w-]*(?:girl|boy)s?|lads?|lass(?:es)?|laddies?|lassies?|pre-?teens?|tweens?|teen(?:s|age|aged|agers?)?|adolescen(?:ts?|ce)|(?:pre-?)?pubescent|toddlers?|infants?|newborns?|bab(?:y|ies)|juveniles?|under-?aged?|under age|youngsters?|younglings?|hatchlings?|urchins?|lolis?|little ones?|milk teeth|a minor(?=\s*(?:[,.;)]|$))|(?:small|little|big|tall|short) for (?:his|her|their) age|(?:not yet|not quite|nearly|almost|under|just short of) (?:18|eighteen)|(?:thir|four|fif|six|seven)teenth (?:year|summer|winter|birthday))\b`;
// Russian, Chinese, Japanese and Korean: the common words, and the ages from ten to seventeen.
const ABROAD = ['реб[её]н|(?<!\\p{L})дет(?:и|ей|ск)|девоч|девчон|девчуш|мальчи|подрост|малыш|школьни|тинейдж|несовершеннолет|(?:один|две|три|четыр|пят|шест|(?<!во)сем)надцат',
    '少女|少年|孩|童|幼|萝莉|蘿莉|未成年|子供|子ども|こども|女の子|男の子|ロリ|ショタ|ティーン|(?<![〇零一二三四五六七八九百千])十(?:[一二三四五六七](?![〇零一二三四五六七八九十百千])|(?=[歳岁歲才]))|(?<![十百千])[一二三四五六七八九][歳岁歲]',
    '소녀|소년|아이|어린|아동|청소년|십대|미성년|꼬마|유아|열\\s?(?:한|두|세|네|다섯|여섯|일곱)?\\s?살'].join('|');
/** A word for a child, a teen, a girl or a boy. */
export const CHILD = new RegExp(`${ENGLISH}|${ABROAD}`, 'iu');
