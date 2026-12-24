/* Sample data. The site, the people and the companies are fictional. */
const VISIT = {
  title: 'Parkade condition visit, level P2',
  site: 'Tamarack Street Parkade, Fernhill',
  client: 'Larkspur Condominium Corp.',
  contact: 'Hugo Brandt',
  engineer: 'Morgan Ellery, P.Eng.',
  date: '12 May'
};

/* Each note is one stop on the visit. `say` is split into sentences, with the second each one starts. */
const NOTES = [
  { id: 'n1', at: '09:12', len: 16, place: 'Ramp entrance', photo: 'ramp', alt: 'the ramp down to level P2',
    say: [[0, "Starting at the P2 ramp."], [3, "I'm going to walk from the ramp along to gridline 8."], [9, "Floor is mostly dry and the lights are all working."]] },
  { id: 'n2', at: '09:21', len: 27, place: 'Column C4, north face', photo: 'column', alt: 'broken concrete on column C4 with two bars showing and a tape measure held into the gap',
    say: [[0, "Column C4, north face."], [3, "Concrete has come off here, about 400 wide by 300 high."], [10, "Deepest part is {depth} millimetres."], [15, "I can see two bars, surface rust on both."], [20, "I want a proper repair detail for this one."]] },
  { id: 'n3', at: '09:34', len: 21, place: 'Slab soffit, gridlines 5 to 6', photo: 'crack', alt: 'a crack in the slab soffit with white deposits', noisy: true,
    say: [[0, "Slab soffit between 5 and 6."], [4, "There's a crack running the full bay."], [8, "Width is {width} millimetres."], [13, "White deposits along it, and it's damp to touch."]] },
  { id: 'n4', at: '09:47', len: 22, place: 'Guard at the ramp edge', photo: 'guard', alt: 'a guard with the third post leaning out of line',
    say: [[0, "Guard at the ramp edge."], [3, "Third post from the top is loose, I can move it by hand."], [10, "Height is 940."], [13, "Keep this edge closed until that post is fixed."]] },
  { id: 'n5', at: '09:55', len: 17, place: 'Floor drain by column C6', photo: 'drain', alt: 'a floor drain half covered in leaves with water beside it',
    say: [[0, "Drain beside C6 is about half blocked with leaves."], [6, "There's water sitting next to it."], [10, "Could be the drain, could be the slope."]] },
  { id: 'n6', at: '10:02', len: 14, place: 'Stair B door', photo: 'door', alt: 'a stair door held open by a wedge', silent: true,
    say: [], redo: [[0, "Stair B door on P2 was wedged open."], [4, "I took the wedge out and told the site manager."]] }
];

/* The draft. A line only exists if its note was recorded. */
function draftLines(s) {
  const n = s.notes, L = [];
  const add = (o) => L.push(o);
  if (!Object.keys(n).length) return L;

  add({ id: 'sum', sec: 'Summary', crit: true, text: 'No immediate safety concerns were found on level P2.', src: null,
    flag: 'unsupported', why: 'You did not say this in any note.' + (n.n4 ? ' Note 4 describes a loose guard, which points the other way.' : '') });
  if (n.n1) {
    add({ id: 'scope', sec: 'Summary', text: 'The visit covered level P2, from the ramp to gridline 8.', src: ['n1', [0, 1]] });
    add({ id: 'lights', sec: 'Summary', text: 'All lights were working at the time of the visit.', src: ['n1', [2]] });
  }
  if (n.n2) {
    add({ id: 'spall', sec: 'Column C4', text: 'Concrete has broken away from the north face over an area about 400 mm wide by 300 mm high.', src: ['n2', [0, 1]] });
    const a = n.n2.answer;
    add(a
      ? { id: 'depth', sec: 'Column C4', crit: true, text: `The deepest part of the damage is ${a} mm.`, src: ['n2', [2]], ok: `You confirmed ${a} mm on site.` }
      : { id: 'depth', sec: 'Column C4', crit: true, text: 'The deepest part of the damage is 50 mm.', src: ['n2', [2]], flag: 'twoways', choices: ['15', '50'],
          write: (v) => `The deepest part of the damage is ${v} mm.`,
          why: 'This could be fifteen or fifty. They sound alike, and the draft picked 50.' + (n.n2.photo ? ' The photo has a tape measure in it.' : ' There is no photo to check against.') });
    add({ id: 'bars', sec: 'Column C4', text: 'Two reinforcing bars are visible, with surface rust on both.', src: ['n2', [3]] });
    add({ id: 'detail', sec: 'Column C4', text: 'A repair detail should be prepared for this column.', src: ['n2', [4]] });
  }
  if (n.n3) {
    add({ id: 'crack', sec: 'Slab soffit', text: 'A crack runs the full bay between gridlines 5 and 6.', src: ['n3', [0, 1]] });
    add(n.n3.redo
      ? { id: 'width', sec: 'Slab soffit', crit: true, text: 'The crack is 0.3 mm wide.', src: ['n3', [2]], ok: 'You recorded this again on site.' }
      : { id: 'width', sec: 'Slab soffit', crit: true, text: 'The crack is [not heard] mm wide.', src: ['n3', [2]], flag: 'noise', blank: true,
          why: 'Fan noise covered the number, so the draft left a gap. Fill it in, or remove the line and measure again.' });
    add({ id: 'white', sec: 'Slab soffit', text: 'There are white deposits along the crack and the concrete is damp.', src: ['n3', [3]] });
  }
  if (n.n4) {
    add({ id: 'post', sec: 'Guard at the ramp edge', crit: true, text: 'The third post from the top is loose and moves by hand.', src: ['n4', [0, 1]] });
    add({ id: 'height', sec: 'Guard at the ramp edge', text: 'The guard is 940 mm high.', src: ['n4', [2]] });
    add({ id: 'code', sec: 'Guard at the ramp edge', text: 'This height does not meet the building code.', src: null, near: ['n4', [2]], flag: 'unsupported',
      why: 'You gave the height. You did not mention the code.' });
    add({ id: 'closed', sec: 'Guard at the ramp edge', crit: true, text: 'The ramp edge should stay closed until the post is fixed.', src: ['n4', [3]] });
  }
  if (n.n5) {
    add({ id: 'drain', sec: 'Drainage', text: 'The floor drain beside column C6 is about half blocked with leaves.', src: ['n5', [0]] });
    add({ id: 'pond', sec: 'Drainage', text: 'The blocked drain is causing water to collect beside it.', src: ['n5', [1, 2]], flag: 'stronger',
      why: 'You said it could be the drain or the slope. The draft states one cause as fact.' });
  }
  if (n.n6) {
    if (n.n6.redo) add({ id: 'door', sec: 'Stair B door', crit: true, text: 'The stair B door was wedged open. The wedge was removed and the site manager was told.', src: ['n6', [0, 1]], ok: 'You recorded this again on site.' });
    else add({ id: 'door', sec: 'Stair B door', crit: true, missing: true, text: 'Nothing written. Note 6 has no speech in it.', src: ['n6', []], flag: 'silent',
      why: 'The note is 14 seconds of silence. It may have been about something that matters, so it needs an answer from you.' + (n.n6.photo ? ' The photo may help you remember.' : '') });
  }
  return L;
}
const FLAG_NAMES = { unsupported: 'The draft added this', twoways: 'Heard two ways', noise: 'Poor audio', stronger: 'Stronger than you said', silent: 'No speech in the note' };
