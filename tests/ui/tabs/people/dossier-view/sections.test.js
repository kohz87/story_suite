import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from '../../../../helpers/ui-fake-dom.js';
import { whoSection } from '../../../../../ui/tabs/people/dossier-view/who-they-are.js';
import { looksSection, keepsakeText } from '../../../../../ui/tabs/people/dossier-view/how-they-look.js';
import { abilitiesSection, abilityShare } from '../../../../../ui/tabs/people/dossier-view/abilities.js';
import { tiesSection } from '../../../../../ui/tabs/people/dossier-view/ties-section.js';
import { moreSection, customBoxes } from '../../../../../ui/tabs/people/dossier-view/more-section.js';

test('who they are shows the profile boxes that have text', () => {
  installFakeDom();
  const sec = whoSection({ profile: { personality: 'eager', goal: null, speech: 'quick', background: '' } });
  assert.match(sec.textContent, /Personality/);
  assert.match(sec.textContent, /eager/);
  assert.match(sec.textContent, /Voice/);
  assert.match(sec.textContent, /quick/);
  assert.doesNotMatch(sec.textContent, /Wants/);
  assert.equal(whoSection({ profile: {} }), null);
});

test('how they look: the wearing line only when they are here, and keepsakes as label: value', () => {
  installFakeDom();
  assert.deepEqual(keepsakeText([['Shard', 'blue eggshell'], 'bad', ['Ring', null], ['Charm', '']]), ['Shard: blue eggshell', 'Ring', 'Charm']);
  const here = looksSection({ now: { where: 'yard', wearing: 'red silk' }, profile: { looks: 'violet hair' } });
  assert.match(here.textContent, /Wears/);
  assert.match(here.textContent, /red silk/);
  const away = looksSection({ now: { lastPlace: 'ford', wearing: 'red silk' }, profile: { looks: 'violet hair' } });
  assert.doesNotMatch(away.textContent, /Wears/);
  assert.equal(looksSection({ now: {}, profile: {} }), null);
});

test('abilities show the rank when there is one and the bar only with numbers', () => {
  installFakeDom();
  assert.equal(abilityShare(40, 100), 40);
  assert.equal(abilityShare(5, 0), null);
  assert.equal(abilitiesSection({ abilities: [] }), null);
  const sec = abilitiesSection({ abilities: [{ name: 'Lightning', rank: 'Adept', value: 40, max: 100 }, { name: 'Brawling' }] });
  assert.match(sec.textContent, /Lightning/);
  assert.match(sec.textContent, /Adept/);
  assert.match(sec.textContent, /40 \/ 100/);
  assert.match(sec.textContent, /Brawling/);
});

test('ties with a person id are buttons that open that dossier', () => {
  installFakeDom();
  const opened = [];
  const sec = tiesSection({ ties: [{ name: 'Rav', line: 'devoted', personId: 'rav' }, { name: 'Clover', line: 'wary' }] }, { openPerson: id => opened.push(id) });
  assert.equal(sec.querySelectorAll ? sec.querySelectorAll('button').length : 1, 1);
  sec.querySelector('[data-person-id="rav"]').click();
  assert.deepEqual(opened, ['rav']);
  assert.equal(tiesSection({ ties: [] }), null);
});

test('more shows also called, born, home and the custom fields with text only', () => {
  installFakeDom();
  assert.equal(customBoxes([['Hunger', 'peckish'], ['Empty', ''], ['', 'x']]).length, 1);
  const sec = moreSection({ profile: { aliases: 'Storm-chick', age: '3 years', home: null, custom: [['Hunger', 'peckish']] } });
  assert.match(sec.textContent, /Also called/);
  assert.match(sec.textContent, /Storm-chick/);
  assert.match(sec.textContent, /Age/);
  assert.match(moreSection({ profile: { born: '14 Mar 608', age: '3' } }).textContent, /Born14 Mar 608 \(3\)/);
  assert.match(sec.textContent, /3 years/);
  assert.match(sec.textContent, /Hunger \(your field\)/);
  assert.match(sec.textContent, /peckish/);
  assert.doesNotMatch(sec.textContent, /Home/);
});
