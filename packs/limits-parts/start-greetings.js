// A world pack's card text, `content.start.greetings` and `content.start.card`: the fields they may hold and their caps.

export const START_GREETING_LIMITS = Object.freeze({
    count: 8,                 // greetings in one pack (the first is the card's first message)
    label: 40,                // characters in a greeting's label
    text: 8000,               // characters in a greeting's text (longer than LIMITS.string: packs/safety.js)
    cardName: 80,             // characters in the card's name
    cardDescription: 4000,    // characters in the card's description
    greetingFields: Object.freeze(['label', 'text', 'date', 'place', 'you', 'money', 'skills', 'items']),
    cardFields: Object.freeze(['name', 'description']),
});
