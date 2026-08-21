import imgEra1 from '../assets/images/Present.webp';
import imgEra2 from '../assets/images/1914.webp';
import imgEra3 from '../assets/images/1897_Porfirian.webp';
import imgEra4 from '../assets/images/1889_jail_onfire.webp';
import imgEra5 from '../assets/images/1832_jail.webp';

/**
 * Era data is key-based: every translatable string is a dot-path into the
 * locale files (src/i18n/locales/{en,es}.json), resolved at render time via
 * `t()` in the UIController. `yearDisplay` and `imageSrc` are language-neutral.
 */
export const ERAS_DATA = [
  {
    slug: 'unesco',
    yearDisplay: '1993',
    titleKey: 'eras.unesco.title',
    subtitleKey: 'eras.unesco.subtitle',
    badgeKey: 'eras.unesco.badge',
    imageSrc: imgEra1,
    descriptionKey: 'eras.unesco.description',
    narrativeKey: 'eras.unesco.narrative',
    historicalFacts: [
      { labelKey: 'eras.unesco.facts.0.label', valueKey: 'eras.unesco.facts.0.value' },
      { labelKey: 'eras.unesco.facts.1.label', valueKey: 'eras.unesco.facts.1.value' },
      { labelKey: 'eras.unesco.facts.2.label', valueKey: 'eras.unesco.facts.2.value' },
      { labelKey: 'eras.unesco.facts.3.label', valueKey: 'eras.unesco.facts.3.value' }
    ]
  },
  {
    slug: 'revolution',
    yearDisplay: '1914',
    titleKey: 'eras.revolution.title',
    subtitleKey: 'eras.revolution.subtitle',
    badgeKey: 'eras.revolution.badge',
    imageSrc: imgEra2,
    descriptionKey: 'eras.revolution.description',
    narrativeKey: 'eras.revolution.narrative',
    historicalFacts: [
      { labelKey: 'eras.revolution.facts.0.label', valueKey: 'eras.revolution.facts.0.value' },
      { labelKey: 'eras.revolution.facts.1.label', valueKey: 'eras.revolution.facts.1.value' },
      { labelKey: 'eras.revolution.facts.2.label', valueKey: 'eras.revolution.facts.2.value' },
      { labelKey: 'eras.revolution.facts.3.label', valueKey: 'eras.revolution.facts.3.value' }
    ]
  },
  {
    slug: 'porfirian',
    yearDisplay: '1897',
    titleKey: 'eras.porfirian.title',
    subtitleKey: 'eras.porfirian.subtitle',
    badgeKey: 'eras.porfirian.badge',
    imageSrc: imgEra3,
    descriptionKey: 'eras.porfirian.description',
    narrativeKey: 'eras.porfirian.narrative',
    historicalFacts: [
      { labelKey: 'eras.porfirian.facts.0.label', valueKey: 'eras.porfirian.facts.0.value' },
      { labelKey: 'eras.porfirian.facts.1.label', valueKey: 'eras.porfirian.facts.1.value' },
      { labelKey: 'eras.porfirian.facts.2.label', valueKey: 'eras.porfirian.facts.2.value' },
      { labelKey: 'eras.porfirian.facts.3.label', valueKey: 'eras.porfirian.facts.3.value' }
    ]
  },
  {
    slug: 'fire',
    yearDisplay: '1889',
    titleKey: 'eras.fire.title',
    subtitleKey: 'eras.fire.subtitle',
    badgeKey: 'eras.fire.badge',
    imageSrc: imgEra4,
    descriptionKey: 'eras.fire.description',
    narrativeKey: 'eras.fire.narrative',
    historicalFacts: [
      { labelKey: 'eras.fire.facts.0.label', valueKey: 'eras.fire.facts.0.value' },
      { labelKey: 'eras.fire.facts.1.label', valueKey: 'eras.fire.facts.1.value' },
      { labelKey: 'eras.fire.facts.2.label', valueKey: 'eras.fire.facts.2.value' },
      { labelKey: 'eras.fire.facts.3.label', valueKey: 'eras.fire.facts.3.value' }
    ]
  },
  {
    slug: 'jail',
    yearDisplay: '1832',
    titleKey: 'eras.jail.title',
    subtitleKey: 'eras.jail.subtitle',
    badgeKey: 'eras.jail.badge',
    imageSrc: imgEra5,
    descriptionKey: 'eras.jail.description',
    narrativeKey: 'eras.jail.narrative',
    historicalFacts: [
      { labelKey: 'eras.jail.facts.0.label', valueKey: 'eras.jail.facts.0.value' },
      { labelKey: 'eras.jail.facts.1.label', valueKey: 'eras.jail.facts.1.value' },
      { labelKey: 'eras.jail.facts.2.label', valueKey: 'eras.jail.facts.2.value' },
      { labelKey: 'eras.jail.facts.3.label', valueKey: 'eras.jail.facts.3.value' }
    ]
  }
];
