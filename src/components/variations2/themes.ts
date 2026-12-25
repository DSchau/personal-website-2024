import { LAYERS, type Flag } from '@/components/seasons/fragments'

export interface Stage { kind: 'sea' | 'night' | 'footer'; decor: string; flags?: Flag[] }

export interface Variation {
  id: string
  title: string
  /** which live scene it dresses */
  where: string
  /** when it would run */
  window: string
  note: string
  egg: string
  stage: Stage
  /** a line of type set in Geist Serif, for eggs that live in the type */
  type?: { text: string; settings: string }
}

export interface Theme { id: string; title: string; blurb: string; variations: Variation[] }

const stage = (id: string, kind: Stage['kind']): Stage => ({ kind, ...LAYERS[id][kind]! })

export const THEMES: Theme[] = [
  {
    id: 'christmas',
    title: 'Christmas',
    blurb: 'Snow, a sleigh and a string of lights, all in the same ink as the rest.',
    variations: [
      {
        id: 'christmas-sea',
        title: 'First snow',
        where: 'Homepage sea',
        window: 'Dec 1 – 26',
        note: 'Snow drifts down over the sea and melts into the horizon. The far flock of gulls sits this one out.',
        egg: 'Its place in the sky goes to a sleigh and nine reindeer. Count them. Rudolph’s nose is the only red on the page.',
        stage: stage('christmas', 'sea'),
      },
      {
        id: 'christmas-footer',
        title: 'Lights on the Gate',
        where: 'Footer, every page',
        window: 'Dec 1 – 26',
        note: 'Lights strung along the Golden Gate’s main cables, twinkling out of step, with a little snow.',
        egg: 'The family wear Santa hats, except the little one, who went with antlers.',
        stage: stage('christmas', 'footer'),
      },
    ],
  },
  {
    id: 'new-year',
    title: 'New Year’s',
    blurb: 'Fireworks over the night sea and the bay.',
    variations: [
      {
        id: 'new-year-night',
        title: 'Midnight',
        where: '/favorites night',
        window: 'Dec 31 – Jan 1',
        note: 'Engraved fireworks bloom over the night sea, each one climbing from the horizon first and flashing on the water.',
        egg: 'Every 24 seconds one of them bursts into the new year’s number, in gold sparks.',
        stage: stage('new-year', 'night'),
      },
      {
        id: 'new-year-footer',
        title: 'Fireworks over the bay',
        where: 'Footer, every page',
        window: 'Dec 31 – Jan 1',
        note: 'Fireworks over the bay, reflected in the water, and party hats on the family.',
        egg: 'The towers’ lamps, normally a secret you only see on hover, stay lit all night. The older kid has a sparkler.',
        stage: stage('new-year', 'footer'),
      },
    ],
  },
  {
    id: 'halloween',
    title: 'Halloween',
    blurb: 'More fun than scary: the sun carved, and Karl the Fog in the Gate.',
    variations: [
      {
        id: 'halloween-sea',
        title: 'Jack-o’-lantern sun',
        where: 'Homepage sea',
        window: 'Oct 24 – 31',
        note: 'The warm sun was already halfway to a pumpkin, so it gets a stem, ribs and a carved face. Bats replace the near flock of gulls.',
        egg: 'Hover the sun and the carving lights up, candle-coloured.',
        stage: stage('halloween', 'sea'),
      },
      {
        id: 'halloween-footer',
        title: 'Karl the Fog',
        where: 'Footer, every page',
        window: 'Oct 24 – 31',
        note: 'Fog rolls in through the Golden Gate, hiding the deck so only the towers stick out. It stops at the family’s hill. There are pumpkins in the grass.',
        egg: 'The little one is a ghost: a sheet with two eyeholes. And San Francisco’s fog really does have a name.',
        stage: stage('halloween', 'footer'),
      },
    ],
  },
  {
    id: 'birthday',
    title: 'October 8',
    blurb: 'A birthday without saying so: no banner, just a bit of party in each scene.',
    variations: [
      {
        id: 'birthday-sea',
        title: 'Party hat',
        where: 'Homepage sea',
        window: 'Oct 8',
        note: 'Balloons drift up from somewhere past the horizon and float off the top of the scene.',
        egg: 'The sun is wearing a party hat. Hover it and the sun tips the hat to you.',
        stage: stage('birthday', 'sea'),
      },
      {
        id: 'birthday-footer',
        title: 'Bunting on the bridge',
        where: 'Footer, every page',
        window: 'Oct 8',
        note: 'Bunting hangs from the main span, and the kids have balloons.',
        egg: 'One balloon got away. It drifts up past the north tower about every 45 seconds.',
        stage: stage('birthday', 'footer'),
      },
    ],
  },
  {
    id: 'more',
    title: 'And a few more',
    blurb: 'Smaller days. The less anyone expects them, the better they work.',
    variations: [
      {
        id: 'pirate',
        title: 'Talk Like a Pirate Day',
        where: 'Homepage sea',
        window: 'Sep 19',
        note: 'A tall ship sits on the horizon, rocking a little and drifting slowly across.',
        egg: 'It flies a Jolly Roger about four pixels wide.',
        stage: stage('pirate', 'sea'),
      },
      {
        id: 'valentine',
        title: 'Valentine’s Day',
        where: 'Homepage sea',
        window: 'Feb 14',
        note: 'Two gulls break off from the flock and fly together, and a heart is skywritten over the sea, then fades.',
        egg: 'The type joins in. The heading dots that only turn into hearts on hover (Geist Serif’s ELSH axis) are hearts all day.',
        stage: stage('valentine', 'sea'),
        type: { text: 'Dustin Schau · writing, favorites, bio', settings: '"ELSH" 75' },
      },
      {
        id: 'n7',
        title: 'N7 Day',
        where: 'Homepage sea',
        window: 'Nov 7',
        note: 'A mass relay hangs in the sky past the sun, its rings turning slowly.',
        egg: 'Every 36 seconds the Normandy streaks in low over the water and jumps, with a flash of blue at the relay’s core. There’s a thin red stripe down its hull.',
        stage: stage('n7', 'sea'),
      },
      {
        id: 'pi',
        title: 'Pi Day',
        where: 'Homepage sea',
        window: 'Mar 14',
        note: 'The gulls fly in a different set of flocks than usual.',
        egg: 'The flocks have 3, 1, 4, 1 and 5 birds.',
        stage: stage('pi', 'sea'),
      },
    ],
  },
]
