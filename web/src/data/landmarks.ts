import type { Landmark } from '../contracts';

export const LANDMARKS: Landmark[] = [
  // Fuentes: INAH, Museo del Templo Mayor (fundación 1325; hallazgo del monolito de Coyolxauhqui, feb. 1978).
  {
    id: 'templo-mayor',
    name: 'Templo Mayor',
    years: '1325–1521',
    lat: 19.435,
    lon: -99.1312,
    blurb: 'Centro ceremonial de México-Tenochtitlan.\nDescubierto en 1978 bajo el Centro Histórico.',
    era: 'Mexica',
    summary: 'Centro ceremonial de México-Tenochtitlan.',
    facts: ['Aquí se fundó Tenochtitlan en 1325.', 'En 1978 unos electricistas hallaron a Coyolxauhqui.'],
  },
  // Fuentes: Arquidiócesis de México (obra 1573–1813); el nombre «Zócalo» viene del pedestal del monumento a la Independencia, 1843 (verificar).
  {
    id: 'zocalo-catedral',
    name: 'Zócalo y Catedral',
    years: '1573–1813',
    lat: 19.4340,
    lon: -99.1332,
    blurb: 'La plaza mayor de la capital novohispana.\nLa Catedral Metropolitana tardó 240 años en terminarse.',
    era: 'Virreinal',
    summary: 'La plaza mayor de la capital novohispana.',
    facts: ['La Catedral tardó 240 años en terminarse.', '«Zócalo» era un pedestal que nunca se terminó.'],
  },
  // Fuentes: INBAL (obra 1904–1934); hundimiento ~4 m y telón Tiffany de 22 t son cifras divulgadas por INBAL, sin verificar en sitio.
  {
    id: 'bellas-artes',
    name: 'Palacio de Bellas Artes',
    years: '1904–1934',
    lat: 19.4352,
    lon: -99.1413,
    blurb: 'Teatro de mármol con cúpula de estilo art nouveau.\nGuarda murales de Rivera, Orozco y Siqueiros.',
    era: 'Porfiriato',
    summary: 'Teatro de mármol con cúpula art nouveau.',
    facts: ['Se ha hundido unos 4 m en el suelo lacustre.', 'Su telón de cristal Tiffany pesa 22 toneladas.'],
  },
  // Fuentes: Torre Latinoamericana (inaugurada 1956, 182 m); resistió los sismos de 1957 y 1985.
  {
    id: 'torre-latino',
    name: 'Torre Latinoamericana',
    years: '1956',
    lat: 19.4339,
    lon: -99.1406,
    blurb: 'Primer rascacielos del mundo en zona sísmica.\nResistió los terremotos de 1957, 1985 y 2017.',
    era: 'Moderna',
    summary: 'Rascacielos pionero en zona sísmica.',
    facts: ['Resistió los sismos de 1957 y 1985.', 'Con 182 m fue el más alto de Latinoamérica.'],
  },
  // Fuentes: Museo Nacional de la Revolución (obra 1910–1938; restos de Villa y Carranza en el monumento).
  {
    id: 'monumento-revolucion',
    name: 'Monumento a la Revolución',
    years: '1910–1938',
    lat: 19.4361,
    lon: -99.1548,
    blurb: 'Iba a ser el palacio legislativo de Porfirio Díaz.\nSe reconvirtió en monumento tras la Revolución.',
    era: 'Porfiriato',
    summary: 'Palacio legislativo convertido en monumento.',
    facts: ['Iba a ser el Palacio Legislativo de Díaz.', 'Guarda los restos de Villa y Carranza.'],
  },
  // Fuentes: Gobierno de la CDMX (inaugurado 1910); la Victoria alada cayó en el sismo de 1957 y se restauró.
  {
    id: 'angel-independencia',
    name: 'Ángel de la Independencia',
    years: '1910',
    lat: 19.427,
    lon: -99.1677,
    blurb: 'Inaugurado en el centenario de la Independencia.\nSímbolo de Paseo de la Reforma.',
    era: 'Centenario',
    summary: 'Símbolo de Paseo de la Reforma.',
    facts: ['El sismo de 1957 derribó la Victoria alada.', 'Su bronce está recubierto de oro.'],
  },
  // Fuentes: INAH, Museo Nacional de Historia (construcción 1785; defensa de los Niños Héroes, 1847).
  {
    id: 'castillo-chapultepec',
    name: 'Castillo de Chapultepec',
    years: '1785–1864',
    lat: 19.4204,
    lon: -99.1819,
    blurb: 'Construido como casa de campo del virrey.\nFue residencia imperial y hoy es el Museo Nacional de Historia.',
    era: 'Virreinal',
    summary: 'Casa de campo del virrey, hoy museo.',
    facts: ['Fue el único castillo de América con monarcas.', 'Aquí defendieron los Niños Héroes en 1847.'],
  },
  // Fuentes: INAH / Museo Nacional de Antropología (inaugurado en 1964, arq. Pedro Ramírez Vázquez); la columna-paraguas y el monolito de Tláloc son rasgos conocidos del edificio; coordenadas aproximadas (sin verificar).
  {
    id: 'museo-antropologia',
    name: 'Museo Nacional de Antropología',
    years: '1964',
    lat: 19.426,
    lon: -99.1862,
    blurb: 'Guarda la Piedra del Sol y el arte de los pueblos de México.\nSu patio tiene un enorme paraguas de concreto.',
    era: 'Moderna',
    summary: 'Gran museo de las culturas de México.',
    facts: ['Se inauguró en 1964 en el Bosque de Chapultepec.', 'Un solo pilar sostiene su gran paraguas del patio.'],
  },
  // Fuentes: Gobierno de la CDMX; el Parque México (antes Parque San Martín) abrió en 1927 en la Condesa, de estilo art déco; Foro Lindbergh = su teatro al aire libre. Coordenadas aproximadas (sin verificar).
  {
    id: 'parque-mexico',
    name: 'Parque México (Foro Lindbergh)',
    years: '1927',
    lat: 19.4116,
    lon: -99.1717,
    blurb: 'Pulmón art déco de la Condesa, trazado sobre un antiguo hipódromo.\nSu foro al aire libre lleva el nombre de Lindbergh.',
    era: 'Art déco',
    summary: 'Parque art déco de la Condesa.',
    facts: ['Abrió en 1927 sobre el antiguo hipódromo.', 'Su foro lleva el nombre del aviador Lindbergh.'],
  },
  // Fuentes: INAH (Tlatelolco, ciudad gemela de Tenochtitlan; Santiago Tlatelolco 1609; matanza del 2 de octubre de 1968); coordenadas aproximadas (sin verificar).
  {
    id: 'tres-culturas',
    name: 'Plaza de las Tres Culturas',
    years: '1521–1968',
    lat: 19.4519,
    lon: -99.1355,
    blurb: 'Pirámide mexica, templo virreinal y torres modernas en una sola plaza.\nAquí cayó Tlatelolco en 1521.',
    era: 'Mexica',
    summary: 'Tres épocas de México en una plaza.',
    facts: ['Tlatelolco fue la gran plaza de mercado mexica.', 'La plaza guarda memoria del 2 de octubre de 1968.'],
  },
  // Fuentes: Gobierno de la CDMX (Hemiciclo a Juárez, inaugurado en 1910 por el centenario de la Independencia; mármol de Carrara); coordenadas aproximadas (sin verificar).
  {
    id: 'hemiciclo-juarez',
    name: 'Hemiciclo a Juárez',
    years: '1910',
    lat: 19.4349,
    lon: -99.1445,
    blurb: 'Columnata de mármol que rinde homenaje a Benito Juárez.\nDa a la Alameda Central.',
    era: 'Centenario',
    summary: 'Monumento de mármol a Benito Juárez.',
    facts: ['Se inauguró en 1910, por el centenario de la Independencia.', 'Su columnata semicircular es de mármol.'],
  },
  // Fuentes: IDEA.md (evento de inauguración 12–13 dic 2026); modelo procedural, sin verificar.
  {
    id: 'la-utopia',
    name: 'La Utopía',
    years: '2026',
    // Ubicación aproximada (sin verificar): zona Alameda/Centro.
    lat: 19.4365,
    lon: -99.1385,
    blurb: 'Sede de la inauguración de 2026.\nAquí la maqueta de la ciudad se controla con la mano.',
    era: 'Hoy',
    summary: 'Sede de la inauguración de 2026.',
    facts: ['Inauguración: 12 y 13 de diciembre.', 'Aquí la maqueta se controla con la mano.'],
  },
];
