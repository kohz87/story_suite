// The closed list of the fields a person's record may hold in the people domain (NPC State's dossier fields). A key outside the list is refused, so a
// dropped field (archive and retention fields, `status`-style leftovers of old versions) cannot come back through a writer that still sets it.
// Sorted; add a field here in the same change that adds it to NPC State's record (tests/v2/people/fields.test.js checks the list is sorted and covers NPC State's registry keys).
export const PERSON_FIELDS = new Set([
    'abilities', 'age', 'aliases', 'apparentAge', 'apparentAgeAnchor', 'appearance', 'appearanceForms', 'appearanceModelVersion', 'background', 'behaviorProfile',
    'birthDate', 'birthDateCalendarFingerprint', 'birthDateDisplay', 'birthDatePrecision', 'birthDateReason', 'birthDateSource',
    'birthDateSourceMessageId', 'birthDateYearSource', 'birthday', 'calendarAge', 'castFrom', 'condition', 'createdAt', 'currentForm', 'currentFormUnknown',
    'customFields', 'deathCorrection', 'dossierReason', 'fieldChangeDays', 'fieldChangeMessages', 'fieldChanges', 'figurePortrait', 'figurePortraitRemoved', 'followed', 'formPortraits', 'gender', 'goal', 'homeBase', 'id',
    'identityKind', 'impactDay', 'keepsakes', 'keyRelationships', 'lastRelationshipChange', 'lastSeenTurn', 'lastWorldActiveTurn', 'leaveOut', 'level', 'lifeState',
    'lifeStateCertainty', 'lifeStateReason', 'location', 'lookGuess', 'mannerisms', 'manualMemories', 'manualProfileFields', 'manualProfileLocksExplicit',
    'memories', 'memoryFacts', 'memoryStamps', 'meterSetup', 'minor', 'mood', 'name', 'overallAppearance', 'personality',
    'personalityDevelopment', 'portrait', 'portraitPromptNegative', 'portraitPromptPositive', 'portraitPromptReplace', 'portraitSeed',
    'present', 'profileEvidence', 'relationship', 'relationshipEventHistory', 'relationshipMilestones', 'relationshipProgress',
    'relationshipSummary', 'relationshipSummarySource', 'role', 'secrets', 'seenCount', 'species', 'speech', 'speechDevelopment', 'status', 'tieSeen',
    'unclassifiedAppearance', 'updatedAt', 'withYou', 'worldActive',
]);
