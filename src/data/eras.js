import imgEra1 from '../assets/images/era_2026_present_1785615810663.jpg';
import imgEra2 from '../assets/images/era_1914_revolution_1785615820474.jpg';
import imgEra3 from '../assets/images/era_1897_rebirth_1785615831175.jpg';
import imgEra4 from '../assets/images/era_1889_fire_1785615840592.jpg';
import imgEra5 from '../assets/images/era_1832_jail_1785615852664.jpg';

export const ERAS_DATA = [
  {
    id: 'era-present',
    year: 2026,
    yearDisplay: 'PRESENT DAY',
    title: 'UNESCO World Heritage Jewel',
    subtitle: 'Symbol of Zacatecano Cultural Resilience',
    badge: 'UNSECO HERITAGE',
    imageSrc: imgEra1,
    accentColor: '#f27d26',
    secondaryColor: '#f5e6d3',
    particleType: 'dust',
    audioTrack: 'present',
    description: 'Today, Teatro Fernando Calderón stands proudly in the historic center of Zacatecas, framed by quarry stone arches and neoclassical majesty. Restored to perfection, it serves as the cultural heart of the Autonomous University of Zacatecas (UAZ), hosting symphonies, theater productions, and international arts festivals.',
    historicalFacts: [
      { label: 'Architectural Style', value: 'French Neo-Renaissance / Italian Horseshoe' },
      { label: 'Seating Capacity', value: '628 Seats across 4 Tiered Balconies' },
      { label: 'Façade Material', value: 'Quarry Stone (Cantera Rosa de Zacatecas)' },
      { label: 'Current Ownership', value: 'Universidad Autónoma de Zacatecas' }
    ],
    narrative: 'Walking through the foyer today, visitors step on Italian marble under brass chandeliers. The theater stands as a monument to overcoming fires, wars, and centuries of transformation.'
  },
  {
    id: 'era-1914',
    year: 1914,
    yearDisplay: '1914',
    title: 'La Toma de Zacatecas',
    subtitle: 'Battle Scars of the Mexican Revolution',
    badge: 'REVOLUTIONARY ERA',
    imageSrc: imgEra2,
    accentColor: '#d97706',
    secondaryColor: '#fef3c7',
    particleType: 'battle_smoke',
    audioTrack: 'battle',
    description: 'On June 23, 1914, General Pancho Villa’s Division del Norte launched the legendary storming of Zacatecas against the federal forces of Victoriano Huerta. Teatro Calderón became a command shelter and field post. The exterior quarry facade sustained artillery impacts and bullet scars during intense urban combat.',
    historicalFacts: [
      { label: 'Historical Event', value: 'Battle of Zacatecas (La Toma)' },
      { label: 'Commander', value: 'General Francisco "Pancho" Villa' },
      { label: 'Theater Function', value: 'Revolutionary Barracks & Field Hospital' },
      { label: 'Impact', value: 'Facade damage; interior preserved by revolutionary guards' }
    ],
    narrative: 'Amidst cannon blasts echoing from Cerro de la Bufa, the theater stood resolute. Revolutionary troops sheltered in its foyers, leaving enduring bullet marks on the pink quarry exterior that remain preserved to this day.'
  },
  {
    id: 'era-1897',
    year: 1897,
    yearDisplay: '1897',
    title: 'Porfirian Rebirth & Grand Opening',
    subtitle: 'Inauguration of the Neo-Renaissance Masterpiece',
    badge: 'GRAND INAUGURATION',
    imageSrc: imgEra3,
    accentColor: '#d4af37',
    secondaryColor: '#fffbeb',
    particleType: 'gold_glimmer',
    audioTrack: 'opera',
    description: 'Designed by renowned architect George E. King under Governor Jesús Aréchiga, the newly rebuilt Teatro Fernando Calderón held its grand inauguration on May 16, 1897. Featuring imported French metalwork, Venetian mirrors, and an Italian-style horseshoe hall, it became Mexico’s premier opera house outside the capital.',
    historicalFacts: [
      { label: 'Lead Architect', value: 'George E. King (American/Mexican Master)' },
      { label: 'Governor', value: 'General Jesús Aréchiga' },
      { label: 'Inaugural Opera', value: 'Un Ballo in Maschera by Giuseppe Verdi' },
      { label: 'Highlight', value: 'Bronze chandelier crafted in Paris' }
    ],
    narrative: 'The night of May 16, 1897 glittered with silver barons, diplomats, and artists in formal evening gowns. As the orchestra struck the first notes of Verdi, Zacatecas reclaimed its rightful place as Mexico’s cultural titan.'
  },
  {
    id: 'era-1889',
    year: 1889,
    yearDisplay: '1889',
    title: 'The Great Fire of 1889',
    subtitle: 'Tragedy and Ashes of the Wood-Framed Theater',
    badge: 'CATASTROPHIC FIRE',
    imageSrc: imgEra4,
    accentColor: '#ef4444',
    secondaryColor: '#fee2e2',
    particleType: 'fire_embers',
    audioTrack: 'fire',
    description: 'On October 3, 1889, during a rehearsal performance, a misplaced gas lantern ignited backstage curtains in the original wooden theater built in 1833. The inferno rapidly engulfed the ornate wooden stage, balconies, and roof, leaving only charred quarry perimeter walls standing.',
    historicalFacts: [
      { label: 'Date of Fire', value: 'October 3, 1889' },
      { label: 'Cause', value: 'Gas Lamp Ignition on Stage Drapery' },
      { label: 'Damage', value: 'Complete Destruction of Wooden Structure' },
      { label: 'Aftermath', value: 'Public Mobilization to Reconstruct with Fireproof Iron' }
    ],
    narrative: 'Citizens rushed into Hidalgo Avenue carrying buckets from municipal fountains, but the wooden interior was consumed in hours. Out of the ashes grew the fierce determination of Zacatecans to rebuild a fireproof venue using modern iron engineering.'
  },
  {
    id: 'era-1830s',
    year: 1832,
    yearDisplay: '1832 - 1834',
    title: 'The Royal Jail & First Footprint',
    subtitle: 'From Colonial Dungeon to First Wooden Stage',
    badge: 'FOUNDATIONAL ORIGINS',
    imageSrc: imgEra5,
    accentColor: '#94a3b8',
    secondaryColor: '#f1f5f9',
    particleType: 'mist_lantern',
    audioTrack: 'colonial',
    description: 'Before the grand theater existed, this central site housed the "Cárcel Real" (Royal Jail) of Zacatecas, constructed in the 18th century. In 1832, Governor Francisco García Salinas ordered the prison relocated, dedicating the prime footprint to create the city’s very first public theater.',
    historicalFacts: [
      { label: 'Original Purpose', value: 'Cárcel Real de Zacatecas (Royal Prison)' },
      { label: 'Visionary Governor', value: 'Francisco García Salinas ("Tata Pachito")' },
      { label: 'First Construction', value: '1833 Wooden Amphitheater' },
      { label: 'Dedication', value: 'Renamed after playwright Fernando Calderón y Beltrán' }
    ],
    narrative: 'Where prisoners once languished behind thick colonial stone walls, Governor García Salinas envisioned a temple of light, poetry, and civic discourse. In 1833, the first wooden curtain rose above the ancient prison foundations.'
  }
];
