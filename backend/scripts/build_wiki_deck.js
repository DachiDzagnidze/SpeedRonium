// The deck for WikiTrivia. Each line is: year | title | what it is | emblem | Wikipedia page | other page for the picture, or - for none
// Run `node scripts/build_wiki_deck.js` after changing the list. It looks up a picture and a short
// story for every page and writes wikitrivia_deck.json, which is what the server deals from.
const fs = require('node:fs/promises');
const path = require('node:path');

const OUTPUT_PATH = path.join(__dirname, '..', 'data', 'wikitrivia_deck.json');

const LIST = `
-776 | First Olympic Games are held | Festival in ancient Greece | sport | Ancient Olympic Games
-753 | Rome is founded | City of legend | building | Founding of Rome
-490 | Battle of Marathon | Greeks against Persians | sword | Battle of Marathon
-399 | Socrates is put on trial | Greek philosopher | person | Trial of Socrates | Socrates
-331 | Alexandria is founded | City in Egypt | building | Alexandria
-218 | Hannibal crosses the Alps | March with elephants | sword | Hannibal's crossing of the Alps
-44 | Julius Caesar is assassinated | Roman dictator | crown | Assassination of Julius Caesar
-30 | Cleopatra dies | Queen of Egypt | crown | Cleopatra
79 | Vesuvius buries Pompeii | Volcanic eruption | disaster | Pompeii | Mount Vesuvius
80 | The Colosseum opens | Arena in Rome | building | Colosseum
313 | Rome allows Christianity | Edict of Milan | book | Edict of Milan | Constantine the Great
410 | The Visigoths sack Rome | Fall of a capital | sword | Sack of Rome (410)
476 | The last western Roman emperor falls | End of an empire | crown | Romulus Augustulus
537 | Hagia Sophia opens | Church in Constantinople | building | Hagia Sophia
622 | Muhammad moves to Medina | The Hijrah | map | Hijrah | Al-Masjid an-Nabawi
732 | Battle of Tours | Franks against Umayyads | sword | Battle of Tours
793 | Vikings raid Lindisfarne | Attack on a monastery | ship | Lindisfarne
800 | Charlemagne is crowned emperor | King of the Franks | crown | Charlemagne
1054 | Eastern and western churches split | The Great Schism | building | East–West Schism | Pope Leo IX
1066 | Battle of Hastings | Norman conquest of England | sword | Battle of Hastings
1088 | University of Bologna is founded | Oldest university | book | University of Bologna | Archiginnasio of Bologna
1099 | Crusaders capture Jerusalem | End of the First Crusade | sword | Siege of Jerusalem (1099)
1121 | Battle of Didgori | Georgian victory | sword | Battle of Didgori | David IV of Georgia
1163 | Building of Notre-Dame begins | Cathedral in Paris | building | Notre-Dame de Paris
1173 | Building of the Tower of Pisa begins | Leaning bell tower | building | Leaning Tower of Pisa
1187 | Saladin retakes Jerusalem | Sultan of Egypt | sword | Siege of Jerusalem (1187) | Saladin
1206 | Genghis Khan unites the Mongols | Start of an empire | crown | Genghis Khan
1215 | Magna Carta is sealed | Charter of rights | book | Magna Carta
1258 | The Mongols sack Baghdad | End of a golden age | sword | Siege of Baghdad
1271 | Marco Polo sets out for Asia | Merchant of Venice | map | Marco Polo
1325 | Tenochtitlan is founded | Aztec capital | building | Tenochtitlan
1347 | The Black Death reaches Europe | Plague | disaster | Black Death | Danse Macabre
1389 | Battle of Kosovo | Serbs against Ottomans | sword | Battle of Kosovo
1406 | Building of the Forbidden City begins | Palace in Beijing | building | Forbidden City | Hall of Supreme Harmony
1415 | Battle of Agincourt | English longbows win | sword | Battle of Agincourt
1431 | Joan of Arc is executed | French heroine | person | Joan of Arc
1436 | Florence gets its great dome | Cathedral by Brunelleschi | building | Florence Cathedral
1453 | Constantinople falls to the Ottomans | End of Byzantium | sword | Fall of Constantinople
1455 | Gutenberg prints his Bible | First major printed book | book | Gutenberg Bible
1492 | Columbus reaches the Americas | Voyage across the Atlantic | ship | Christopher Columbus
1498 | Vasco da Gama reaches India | Sea route from Europe | ship | Vasco da Gama
1503 | Leonardo starts the Mona Lisa | Painting | art | Mona Lisa
1504 | Michelangelo unveils David | Marble statue | art | David (Michelangelo)
1512 | Sistine Chapel ceiling is finished | Fresco by Michelangelo | art | Sistine Chapel ceiling
1517 | Luther writes his 95 theses | Start of the Reformation | book | Ninety-five Theses
1521 | The Aztec Empire falls | Siege of Tenochtitlan | sword | Fall of Tenochtitlan
1522 | First ship sails around the world | Magellan's expedition | ship | Magellan expedition | Ferdinand Magellan
1543 | Copernicus puts the Sun at the centre | Book on astronomy | science | De revolutionibus orbium coelestium | Nicolaus Copernicus
1561 | St Basil's Cathedral is finished | Church in Moscow | building | Saint Basil's Cathedral
1571 | Battle of Lepanto | Clash of galleys | ship | Battle of Lepanto
1582 | The Gregorian calendar begins | Reform by a pope | book | Gregorian calendar | Pope Gregory XIII
1588 | The Spanish Armada is defeated | Fleet against England | ship | Spanish Armada
1599 | Shakespeare's Globe opens | Theatre in London | film | Globe Theatre | Shakespeare's Globe
1607 | Jamestown is founded | English colony | building | Jamestown, Virginia | Pocahontas
1609 | Galileo points a telescope at the sky | Italian astronomer | science | Galileo Galilei
1616 | William Shakespeare dies | English playwright | person | William Shakespeare
1620 | The Mayflower sails to America | Ship of the Pilgrims | ship | Mayflower
1626 | St Peter's Basilica is consecrated | Church in the Vatican | building | St. Peter's Basilica
1632 | Building of the Taj Mahal begins | Tomb in Agra | building | Taj Mahal
1642 | Rembrandt paints The Night Watch | Dutch painting | art | The Night Watch
1665 | Girl with a Pearl Earring is painted | Work by Vermeer | art | Girl with a Pearl Earring
1666 | Great Fire of London | City fire | disaster | Great Fire of London
1682 | Versailles becomes the royal seat | Palace of Louis XIV | crown | Palace of Versailles
1687 | Newton explains gravity | The Principia | science | Philosophiæ Naturalis Principia Mathematica | Isaac Newton
1703 | Saint Petersburg is founded | City of Peter the Great | building | Saint Petersburg
1709 | Battle of Poltava | Russia against Sweden | sword | Battle of Poltava
1719 | Robinson Crusoe is published | Novel by Daniel Defoe | book | Robinson Crusoe | Daniel Defoe
1725 | Vivaldi publishes The Four Seasons | Violin concertos | music | The Four Seasons (Vivaldi) | Antonio Vivaldi
1752 | Franklin flies a kite in a storm | Lightning experiment | invention | Kite experiment
1755 | An earthquake destroys Lisbon | Disaster in Portugal | disaster | 1755 Lisbon earthquake | Lisbon
1759 | The British Museum opens | Museum in London | building | British Museum
1762 | Catherine the Great takes the throne | Empress of Russia | crown | Catherine the Great
1770 | Captain Cook reaches Australia | English explorer | ship | James Cook
1773 | Boston Tea Party | Protest against a tax | ship | Boston Tea Party
1776 | The United States declares independence | Founding document | book | United States Declaration of Independence
1781 | Uranus is discovered | Planet | rocket | Uranus
1783 | People fly in a hot-air balloon | Montgolfier brothers | invention | Montgolfier brothers
1786 | The Marriage of Figaro premieres | Opera by Mozart | music | The Marriage of Figaro | Wolfgang Amadeus Mozart
1789 | The Bastille is stormed | Start of the French Revolution | sword | Storming of the Bastille
1793 | The Louvre opens as a museum | Museum in Paris | building | Louvre
1795 | Battle of Krtsanisi | Persians take Tbilisi | sword | Battle of Krtsanisi | Heraclius II of Georgia
1796 | Edward Jenner tests a vaccine | Fight against smallpox | science | Edward Jenner
1799 | The Rosetta Stone is found | Key to hieroglyphs | map | Rosetta Stone
1804 | Napoleon crowns himself emperor | Ruler of France | crown | Coronation of Napoleon | Napoleon
1805 | Battle of Trafalgar | Victory of Lord Nelson | ship | Battle of Trafalgar
1812 | Napoleon invades Russia | March on Moscow | sword | French invasion of Russia
1813 | Pride and Prejudice is published | Novel by Jane Austen | book | Pride and Prejudice | Jane Austen
1815 | Battle of Waterloo | Napoleon's last battle | sword | Battle of Waterloo
1818 | Frankenstein is published | Novel by Mary Shelley | book | Frankenstein | Mary Shelley
1821 | Greek War of Independence begins | Revolt against the Ottomans | sword | Greek War of Independence
1824 | Beethoven's Ninth premieres | Symphony in Vienna | music | Symphony No. 9 (Beethoven) | Ludwig van Beethoven
1825 | First public steam railway opens | Trains in England | invention | Stockton and Darlington Railway | Locomotion No. 1
1830 | Liberty Leading the People is painted | Work by Delacroix | art | Liberty Leading the People
1831 | Darwin sets sail on the Beagle | Voyage of discovery | ship | HMS Beagle
1837 | Victoria becomes queen | Queen of the United Kingdom | crown | Queen Victoria
1839 | The daguerreotype is announced | First practical photography | invention | Daguerreotype | Louis Daguerre
1844 | First long-distance telegraph message | Sent by Samuel Morse | invention | Samuel Morse
1846 | Neptune is discovered | Planet | rocket | Neptune
1848 | California Gold Rush begins | Hunt for gold | map | California gold rush
1851 | Moby-Dick is published | Novel by Herman Melville | book | Moby-Dick | Sperm whale
1853 | The Crimean War begins | Russia against the Ottomans | sword | Crimean War
1859 | Darwin publishes On the Origin of Species | Book on evolution | science | On the Origin of Species | Charles Darwin
1859 | Big Ben rings for the first time | Clock tower in London | building | Big Ben
1861 | American Civil War begins | North against South | sword | American Civil War
1863 | The London Underground opens | First metro | invention | London Underground
1865 | Abraham Lincoln is assassinated | US president | person | Assassination of Abraham Lincoln | Abraham Lincoln
1865 | Alice's Adventures in Wonderland is published | Book by Lewis Carroll | book | Alice's Adventures in Wonderland
1867 | The United States buys Alaska | Deal with Russia | map | Alaska Purchase
1869 | The Suez Canal opens | Waterway in Egypt | ship | Suez Canal
1869 | Mendeleev presents the periodic table | Chart of the elements | science | Dmitri Mendeleev
1872 | Yellowstone becomes a national park | First of its kind | map | Yellowstone National Park
1876 | The telephone is patented | Alexander Graham Bell | invention | Alexander Graham Bell
1877 | Swan Lake premieres | Ballet by Tchaikovsky | music | Swan Lake
1877 | Edison invents the phonograph | Sound recorder | invention | Phonograph
1882 | Building of the Sagrada Família begins | Church in Barcelona | building | Sagrada Família
1883 | Krakatoa erupts | Volcano in Indonesia | disaster | 1883 eruption of Krakatoa | Krakatoa
1883 | The Brooklyn Bridge opens | Bridge in New York | building | Brooklyn Bridge
1883 | The Orient Express makes its first trip | Luxury train | invention | Orient Express
1886 | The Statue of Liberty is unveiled | Gift from France | building | Statue of Liberty
1886 | Coca-Cola goes on sale | Soft drink | invention | Coca-Cola
1886 | Karl Benz patents his car | First practical car | invention | Benz Patent-Motorwagen
1888 | Jack the Ripper terrorises London | Unknown killer | person | Jack the Ripper
1889 | The Eiffel Tower opens | Tower in Paris | building | Eiffel Tower
1889 | Van Gogh paints The Starry Night | Dutch painter | art | The Starry Night
1889 | Nintendo is founded | Maker of playing cards | game | Nintendo
1891 | Basketball is invented | Indoor sport | sport | Basketball
1893 | Edvard Munch paints The Scream | Norwegian painting | art | The Scream
1895 | X-rays are discovered | Wilhelm Röntgen | science | X-ray | Wilhelm Röntgen
1895 | The Lumière brothers show their films | Birth of cinema | film | Auguste and Louis Lumière
1897 | Dracula is published | Novel by Bram Stoker | book | Dracula | Bram Stoker
1899 | FC Barcelona is founded | Football club | sport | FC Barcelona | Camp Nou
1901 | First Nobel Prizes are awarded | Prize from Sweden | science | Nobel Prize | Alfred Nobel
1903 | The Wright brothers fly | First powered aeroplane | invention | Wright Flyer
1903 | First Tour de France | Cycling race | sport | Tour de France | Maurice Garin
1905 | Einstein publishes special relativity | Theory in physics | science | Special relativity | Albert Einstein
1906 | Earthquake strikes San Francisco | Disaster in California | disaster | 1906 San Francisco earthquake
1908 | Ford builds the Model T | Car for everyone | invention | Ford Model T
1911 | Amundsen reaches the South Pole | Norwegian explorer | map | Amundsen's South Pole expedition | Roald Amundsen
1912 | The Titanic sinks | Ocean liner | ship | Titanic
1914 | The Panama Canal opens | Atlantic to Pacific | ship | Panama Canal | Panama Canal locks
1914 | World War I begins | The Great War | sword | World War I
1917 | Bolsheviks seize power in Russia | October Revolution | sword | October Revolution
1918 | Georgia declares independence | First republic | map | Democratic Republic of Georgia | Noe Zhordania
1922 | Tutankhamun's tomb is found | Boy king of Egypt | crown | Tomb of Tutankhamun | Mask of Tutankhamun
1923 | Disney is founded | Film studio | film | The Walt Disney Company | Walt Disney
1923 | Turkey becomes a republic | Led by Atatürk | map | Turkey | Mustafa Kemal Atatürk
1926 | Winnie-the-Pooh is published | Book by A. A. Milne | book | Winnie-the-Pooh (book) | Winnie-the-Pooh
1927 | Lindbergh flies across the Atlantic | Solo and non-stop | invention | Charles Lindbergh
1928 | Penicillin is discovered | First antibiotic | science | Penicillin | Alexander Fleming
1928 | Mickey Mouse appears in Steamboat Willie | Cartoon | film | Steamboat Willie
1929 | Wall Street crashes | Stock market panic | disaster | Wall Street Crash of 1929 | Wall Street
1930 | Pluto is discovered | Dwarf planet | rocket | Pluto
1930 | First football World Cup | Won by Uruguay | sport | FIFA World Cup
1931 | The Empire State Building opens | Tower in New York | building | Empire State Building
1931 | Christ the Redeemer is finished | Statue in Rio | building | Christ the Redeemer (statue)
1932 | Lego is founded | Danish toy maker | game | The Lego Group | Lego
1933 | King Kong is released | Film with a giant ape | film | King Kong (1933 film)
1937 | The Golden Gate Bridge opens | San Francisco | building | Golden Gate Bridge
1937 | The Hindenburg burns | German airship | disaster | Hindenburg disaster
1937 | The Hobbit is published | Book by J. R. R. Tolkien | book | The Hobbit | J. R. R. Tolkien
1938 | Superman makes his debut | Comic book hero | book | Superman
1939 | World War II begins | Invasion of Poland | sword | Invasion of Poland
1939 | The Wizard of Oz is released | Film musical | film | The Wizard of Oz
1940 | The first McDonald's opens | Restaurant in California | building | McDonald's
1941 | Pearl Harbor is attacked | US naval base | ship | Attack on Pearl Harbor
1943 | The Little Prince is published | Book by Saint-Exupéry | book | The Little Prince | Antoine de Saint-Exupéry
1944 | D-Day | Landings in Normandy | sword | Normandy landings
1945 | The United Nations is founded | World organisation | map | United Nations
1947 | India becomes independent | End of British rule | map | Indian independence movement | Mahatma Gandhi
1947 | The transistor is invented | Heart of electronics | invention | Transistor
1949 | People's Republic of China is proclaimed | Mao Zedong | map | Proclamation of the People's Republic of China | Mao Zedong
1949 | NATO is founded | Military alliance | sword | NATO
1950 | First Peanuts strip | Charlie Brown and Snoopy | book | Peanuts | Charles M. Schulz
1952 | Elizabeth II becomes queen | Queen of the United Kingdom | crown | Elizabeth II
1953 | Mount Everest is climbed | Hillary and Tenzing | map | 1953 British Mount Everest expedition | Mount Everest
1953 | Structure of DNA is solved | The double helix | science | DNA
1953 | Stadio Olimpico opens | Sports stadium in Rome | sport | Stadio Olimpico
1954 | The Lord of the Rings is published | The Fellowship of the Ring | book | The Fellowship of the Ring
1955 | Disneyland opens | Theme park | building | Disneyland
1956 | First Eurovision Song Contest | Held in Switzerland | music | Eurovision Song Contest
1957 | Sputnik is launched | First satellite | rocket | Sputnik 1
1959 | Barbie goes on sale | Doll | game | Barbie | -
1960 | Psycho is released | Film by Alfred Hitchcock | film | Psycho (1960 film) | Alfred Hitchcock
1961 | Yuri Gagarin flies into space | First human in orbit | rocket | Vostok 1 | Yuri Gagarin
1961 | The Berlin Wall is built | Divided city | building | Berlin Wall
1962 | Cuban Missile Crisis | Cold War stand-off | rocket | Cuban Missile Crisis
1962 | Spider-Man makes his debut | Comic book hero | book | Spider-Man
1962 | First James Bond film is released | Dr. No | film | Dr. No (film) | Sean Connery
1963 | John F. Kennedy is assassinated | US president | person | Assassination of John F. Kennedy | John F. Kennedy
1963 | “I Have a Dream” | Martin Luther King Jr. | person | I Have a Dream
1965 | First spacewalk | Alexei Leonov | rocket | Voskhod 2 | Alexei Leonov
1966 | Tbilisi Metro opens | Underground in Georgia | invention | Tbilisi Metro
1966 | Star Trek goes on air | TV series | film | Star Trek: The Original Series | Leonard Nimoy
1967 | First human heart transplant | Christiaan Barnard | science | Heart transplantation | Christiaan Barnard
1969 | Humans walk on the Moon | Apollo 11 | rocket | Apollo 11
1969 | Woodstock takes place | Music festival | music | Woodstock
1972 | Pong is released | Arcade game | game | Pong
1972 | The Godfather is released | Mafia film | film | The Godfather | Marlon Brando
1973 | The Sydney Opera House opens | Concert hall | building | Sydney Opera House
1974 | The Terracotta Army is found | Clay soldiers | map | Terracotta Army
1974 | The Rubik's Cube is invented | Puzzle from Hungary | game | Rubik's Cube
1975 | Microsoft is founded | Software company | invention | Microsoft | Bill Gates
1975 | Queen releases Bohemian Rhapsody | Rock song | music | Bohemian Rhapsody | Freddie Mercury
1976 | Apple is founded | Computer company | invention | Apple Inc. | Apple I
1977 | Star Wars is released | Film by George Lucas | film | Star Wars (film) | George Lucas
1977 | Voyager 1 is launched | Space probe | rocket | Voyager 1
1978 | Space Invaders is released | Arcade game | game | Space Invaders
1979 | The Walkman goes on sale | Portable music player | music | Walkman | Cassette tape
1980 | Pac-Man is released | Arcade game | game | Pac-Man
1981 | First space shuttle flight | Columbia | rocket | STS-1 | Space Shuttle Columbia
1981 | Dinamo Tbilisi wins a European cup | Football club | sport | FC Dinamo Tbilisi | Boris Paichadze Dinamo Arena
1982 | Michael Jackson releases Thriller | Pop album | music | Thriller (album) | Michael Jackson
1984 | Apple launches the Macintosh | Personal computer | invention | Macintosh 128K
1985 | Super Mario Bros. is released | Video game | game | Super Mario Bros. | Nintendo Entertainment System
1985 | The wreck of the Titanic is found | Deep-sea discovery | ship | Wreck of the Titanic
1986 | Chernobyl disaster | Nuclear accident | disaster | Chernobyl disaster
1989 | The Berlin Wall falls | End of a divided city | building | Fall of the Berlin Wall
1989 | Nintendo releases the Game Boy | Handheld console | game | Game Boy
1990 | Hubble is launched | Space telescope | rocket | Hubble Space Telescope
1990 | Nelson Mandela is freed | South African leader | person | Nelson Mandela
1991 | The Soviet Union dissolves | End of the Cold War | map | Dissolution of the Soviet Union | Mikhail Gorbachev
1991 | Ötzi the Iceman is found | Mummy in the Alps | science | Ötzi
1993 | Jurassic Park is released | Dinosaur film | film | Jurassic Park (film) | Tyrannosaurus
1994 | The Channel Tunnel opens | England to France | invention | Channel Tunnel
1994 | Sony releases the PlayStation | Games console | game | PlayStation (console)
1995 | Toy Story is released | First computer-animated feature | film | Toy Story
1996 | Dolly the sheep is born | First cloned mammal | science | Dolly (sheep) | Sheep
1997 | First Harry Potter book is published | Novel by J. K. Rowling | book | Harry Potter and the Philosopher's Stone | J. K. Rowling
1997 | Deep Blue beats Garry Kasparov | Computer against champion | game | Deep Blue versus Garry Kasparov | Garry Kasparov
1998 | Google is founded | Search engine | invention | Google | Googleplex
1999 | The Matrix is released | Science fiction film | film | The Matrix | Keanu Reeves
2001 | Wikipedia goes online | Free encyclopedia | book | Wikipedia
2001 | Apple releases the iPod | Music player | music | iPod
2003 | Rose Revolution | Peaceful change in Georgia | map | Rose Revolution
2004 | Facebook is launched | Social network | invention | Facebook | Mark Zuckerberg
2005 | YouTube goes online | Video site | film | YouTube | -
2006 | Pluto stops being a planet | Vote by astronomers | rocket | IAU definition of planet | Pluto
2007 | The first iPhone goes on sale | Smartphone | invention | iPhone (1st generation)
2008 | The Large Hadron Collider starts up | Particle accelerator | science | Large Hadron Collider | Compact Muon Solenoid
2009 | Usain Bolt runs 100 m in 9.58 s | World record | sport | Usain Bolt
2010 | The Burj Khalifa opens | Tallest building | building | Burj Khalifa | Downtown Dubai
2011 | Battlefield 3 is released | Video game by DICE | game | Battlefield 3
2012 | Curiosity lands on Mars | NASA rover | rocket | Curiosity (rover)
2012 | The Higgs boson is found | Elementary particle | science | Higgs boson | Peter Higgs
2013 | Grand Theft Auto V is released | Video game | game | Grand Theft Auto V
2015 | A probe flies past Pluto | New Horizons | rocket | New Horizons
2016 | Pokémon Go is released | Mobile game | game | Pokémon Go
2018 | A car is launched into space | Falcon Heavy test flight | rocket | Elon Musk's Tesla Roadster
2019 | First image of a black hole | Event Horizon Telescope | rocket | Messier 87 | Supermassive black hole
2019 | Notre-Dame burns | Fire in Paris | disaster | Notre-Dame fire
2021 | The James Webb telescope is launched | Space observatory | rocket | James Webb Space Telescope
2022 | ChatGPT is released | AI chatbot | invention | ChatGPT
2022 | Elizabeth II dies | Queen of the United Kingdom | crown | Death and state funeral of Elizabeth II | Buckingham Palace
2024 | Georgia plays at its first men's Euro | Football tournament | sport | Georgia national football team | Khvicha Kvaratskhelia
`;

const PAUSE = 2000; // ms between two requests
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Wikipedia answers 429 when it is asked too often, and says how many seconds to stay away.
async function askPolitely(url, tries = 5) {
  const res = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': 'trivia-deck-builder/1.0' } });
  if (res.ok) return res.json();
  if (res.status !== 429 || tries <= 1) throw new Error(`Wikipedia HTTP ${res.status}`);
  const seconds = Number(res.headers.get('retry-after')) || 30;
  console.log(`Asked to slow down, waiting ${seconds} s`);
  await wait(seconds * 1000);
  return askPolitely(url, tries - 1);
}

const parse = () =>
  LIST.trim().split('\n').map((line, i) => {
    const [year, title, category, icon, page, picture = page] = line.split('|').map((s) => s.trim());
    return { id: `wd-${i + 1}`, year: Number(year), title, category, icon, page, picture };
  });

async function lookUp(titles, params) {
  const url = new URL('https://en.wikipedia.org/w/api.php');
  const query = { action: 'query', format: 'json', formatversion: '2', redirects: '1', titles: titles.join('|'), ...params };
  for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);
  const { query: found } = await askPolitely(url);
  const pages = new Map(found.pages.map((p) => [p.title, p]));
  const follow = new Map([...(found.normalized ?? []), ...(found.redirects ?? [])].map((r) => [r.from, r.to]));
  return new Map(titles.map((t) => {
    let name = t;
    while (follow.has(name)) name = follow.get(name);
    return [t, pages.get(name)];
  }));
}

async function lookUpAll(titles, params) {
  const all = new Map();
  const list = [...new Set(titles)];
  for (let i = 0; i < list.length; i += 20) {
    for (const [title, page] of await lookUp(list.slice(i, i + 20), params)) all.set(title, page);
    await wait(PAUSE);
  }
  return all;
}

const MAX_STORY = 150; // what fits on the back of a card

// The first sentence or two of an article, without pronunciations and other asides in brackets.
function shorten(text = '') {
  let plain = text.split('\n')[0];
  while (/\([^()]*\)/.test(plain)) plain = plain.replace(/\s*\([^()]*\)/g, '');
  plain = plain.replace(/\s+([,.;])/g, '$1').replace(/\s+/g, ' ').trim();
  let story = '';
  for (const { segment } of new Intl.Segmenter('en', { granularity: 'sentence' }).segment(plain)) {
    const unfinished = /\b(St|No|Dr|Mr|Jr|Inc|U\.S|[A-Z])\.\s*$/.test(story);
    if (story && !unfinished && (story + segment).length > MAX_STORY) break;
    story += segment;
  }
  story = story.trim();
  return story.length <= MAX_STORY ? story : `${story.slice(0, MAX_STORY).replace(/[\s,;:]+\S*$/, '')}…`;
}

async function buildDeck() {
  const cards = parse();
  const texts = await lookUpAll(cards.map((c) => c.page), { prop: 'extracts|info', inprop: 'url', exintro: '1', explaintext: '1', exlimit: '20' });
  // Only pictures under a free licence are returned. The rest are drawn as an emblem by the game.
  const pictures = await lookUpAll(cards.map((c) => c.picture).filter((p) => p !== '-'), { prop: 'pageimages', piprop: 'thumbnail', pithumbsize: '330', pilimit: '50', pilicense: 'free' });

  const doubts = [];
  const deck = cards.map(({ page, picture, ...card }) => {
    const text = texts.get(page);
    if (!text || text.missing) doubts.push(`no page: ${page}`);
    else if (!text.extract?.includes(String(Math.abs(card.year)))) doubts.push(`year not in the introduction: ${card.year} ${card.title}`);
    return { ...card, summary: shorten(text?.extract), image: pictures.get(picture)?.thumbnail?.source ?? null, link: text?.canonicalurl ?? null };
  });
  await fs.writeFile(OUTPUT_PATH, `${JSON.stringify(deck, null, 1)}\n`, 'utf8');
  return { deck, doubts };
}

if (require.main === module) {
  buildDeck()
    .then(({ deck, doubts }) => {
      console.log(`Saved ${deck.length} cards, ${deck.filter((c) => c.image).length} with a picture`);
      if (doubts.length) console.log(`Worth checking:\n  ${doubts.join('\n  ')}`);
    })
    .catch((err) => {
      console.error('Could not build the deck:', err.message);
      process.exitCode = 1;
    });
}
