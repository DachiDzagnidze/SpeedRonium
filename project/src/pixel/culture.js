// What each country looks like on the globe: a colour borrowed from its flag or its culture,
// and the thing it is known for around the world.
export const TONES = {
  ro: '#f290a8', co: '#f4907c', br: '#cf6f72', am: '#f2ae62', go: '#f0d06a', sa: '#e4cb98', iv: '#efe7d2', cl: '#c99a72',
  li: '#c0da68', le: '#80cc78', ja: '#5dc49c', te: '#58c0bd', pe: '#8ea6ee', vi: '#ab90ec', or: '#d48ede', pi: '#f5aad2',
};
const NEUTRAL = '#a9bcae';

// id, colour, drawing, "Known for …"
const TABLE = `
004 cl lapis lapis lazuli
008 co eagle the two-headed eagle on its flag
012 ja dune the Sahara
020 ro skis skiing in the Pyrenees
024 co falls Kalandula Falls
028 te island its 365 beaches
032 te ball football and tango
051 am apricot apricots
036 go roo kangaroos
040 pi violin Mozart and waltzes
031 te flame being the Land of Fire
044 te pig swimming pigs
048 co pearl pearl diving
050 ja tiger Bengal tigers
052 go fish flying fish
112 ja bison European bison
056 sa waffle waffles
084 vi bluehole the Great Blue Hole
204 co mask Vodun festivals
064 or dragon the Thunder Dragon
068 or salt the Uyuni salt flats
070 pe bridge the old bridge of Mostar
072 te elephant huge herds of elephants
076 le christ Christ the Redeemer
096 sa mosque golden-domed mosques
100 ja rose the Rose Valley
854 ja film Africa's biggest film festival
108 pi drum royal drummers
132 pe mic morna songs
116 pe angkor Angkor Wat
120 br lion the Indomitable Lions
124 co moose moose and maple syrup
140 am elephant forest elephants
148 vi arch the stone arches of Ennedi
152 br moai the moai of Easter Island
156 co wall the Great Wall
170 go emerald emeralds and coffee
174 li flower ylang-ylang perfume
188 le frog rainforest tree frogs
191 or tie inventing the necktie
192 br car classic cars
196 am shell the birthplace of Aphrodite
203 or castle Prague Castle
180 te volcano the Nyiragongo volcano
208 ro brick LEGO bricks
262 te salt the salt lake Assal
212 li parrot the sisserou parrot
214 co baseball baseball
218 pe tortoise Galápagos giant tortoises
818 go pyramid the pyramids of Giza
222 go wave surfing
226 pe turtle sea turtles
232 vi bike cycling
233 te laptop doing everything online
748 br shield the shield on its flag
231 le lalibela the rock churches of Lalibela
242 pi rugby rugby sevens
246 iv santahat Santa's home in Lapland
250 pe eiffel the Eiffel Tower
266 go hippo hippos on the beach
270 te bird birdwatching
268 br svan Svan towers and khachapuri
276 li gate the Brandenburg Gate
288 go kente kente cloth
300 pe temple the Parthenon
308 ro nutmeg nutmeg
320 te maya the Maya city of Tikal
324 ro drum djembe drums
624 li cashew cashew nuts
328 am falls Kaieteur Falls
332 vi castle the Citadelle Laferrière
340 pi parrot scarlet macaws
348 li cube the Rubik's Cube
352 te geyser geysers and volcanoes
356 am taj the Taj Mahal
360 co lizard Komodo dragons
364 li rug Persian carpets
368 sa ziggurat the ziggurat of Ur
372 le clover shamrocks
376 pe orange Jaffa oranges
380 le pisa the Leaning Tower of Pisa
384 am cocoa growing the most cocoa
388 go bolt reggae and Usain Bolt
392 pi torii torii gates and cherry blossom
400 ro petra Petra
398 go rocket the Baikonur spaceport
404 ro lion safaris
296 co sunrise the first sunrise of each day
XKX go star being Europe's newest country
414 te balltower the Kuwait Towers
417 pi yurt yurts
418 le stupa the golden stupa Pha That Luang
428 br note song festivals
422 ja cedar cedar trees
426 sa hat the mokorotlo straw hat
430 te star the lone star on its flag
434 ro ruins the Roman city of Leptis Magna
438 vi stamp postage stamps
440 go amber Baltic amber
442 ro castle the fortress of Luxembourg City
450 co baobab baobabs and lemurs
454 br fish the fish of Lake Malawi
458 te petronas the Petronas Towers
462 te hut villas on the water
466 go mudmosque the Great Mosque of Djenné
470 iv cross the Knights of Malta
584 pe sail outrigger canoes
478 li train one of the world's longest trains
480 pi dodo the dodo
484 le maya Chichén Itzá and tacos
583 am stonemoney the stone money of Yap
498 co grapes the world's largest wine cellar
492 br racecar the Monaco Grand Prix
496 am horse horse riders of the steppe
499 am mountain the Bay of Kotor
504 br tagine tagines
508 go shrimp giant prawns
104 go stupa golden pagodas
516 am dune the red dunes of Sossusvlei
520 pe island being the smallest island country
524 br everest Mount Everest
528 am windmill windmills and tulips
554 vi kiwi kiwi birds
558 am volcano the Masaya volcano
562 am giraffe the last West African giraffes
566 le mic Afrobeats
408 am mountain Mount Paektu
807 iv lake Lake Ohrid
578 co viking Vikings and fjords
512 co sail wooden dhows
586 ja truck painted trucks
585 am jelly Jellyfish Lake
275 li olive olive groves
591 br ship the Panama Canal
598 li paradise birds of paradise
600 pi harp the Paraguayan harp
604 co llama llamas and Machu Picchu
608 pe jeepney jeepneys
616 ro pierogi pierogi
620 ja rooster the rooster of Barcelos
634 br trophy the 2022 World Cup
178 or gorilla lowland gorillas
642 or bat Dracula's castle
643 vi basil Saint Basil's Cathedral
646 le gorilla mountain gorillas
659 li monkey green monkeys
662 te pitons the Pitons
670 go sail sailing the Grenadines
882 co hut open-sided fale houses
674 pe castle three towers on a mountain
678 li cocoa chocolate
682 le mosque the pilgrimage to Mecca
686 pi pinklake the pink Lake Retba
688 br raspberry raspberries
690 te tortoise Aldabra giant tortoises
694 pe gem diamonds
702 br supertree Gardens by the Bay
703 te mountain the High Tatras
705 cl lake Lake Bled
090 ja shell shell money
706 pe camel camels
710 vi tablemt Table Mountain
410 iv mic K-pop
728 iv antelope the great antelope migration
724 go sagrada the Sagrada Família
144 vi tea Ceylon tea
729 cl meroe the pyramids of Meroë
740 co bluefrog blue poison dart frogs
752 go dala the Dala horse
756 co cheese cheese and the Alps
760 am ruins the ruins of Palmyra
158 le boba bubble tea
762 iv mountain the Pamir Mountains
834 am kili Kilimanjaro
764 pi elephant elephants
626 br croc the legend of the crocodile
768 vi mudhut the tower houses of Koutammakou
776 br whale swimming with whales
780 ro steelpan the steelpan
788 co bluedoor the blue doors of Sidi Bou Said
792 co balloon balloons over Cappadocia
795 te crater the burning Darvaza crater
798 go tv the .tv web address
800 sa crane the grey crowned crane
804 go sunflower sunflowers
784 pi burj the Burj Khalifa
826 br bigben Big Ben
840 pe liberty the Statue of Liberty
858 go mate mate
860 pe bluedome the blue domes of Samarkand
548 am volcano the Yasur volcano
336 go dome Saint Peter's Basilica
862 ro falls Angel Falls
704 br pho pho
887 go dragonblood the dragon's blood trees of Socotra
894 vi falls Victoria Falls
716 le stonecity the stone city of Great Zimbabwe
`;

const ALL = new Map(
  TABLE.trim().split('\n').map((line) => {
    const [, id, tone, art, known] = line.match(/^(\S+) (\S+) (\S+) (.+)$/);
    return [id, { tone: TONES[tone], art, known }];
  })
);

export const cultureOf = (id) => ALL.get(id) || null;
export const toneOf = (id) => ALL.get(id)?.tone || NEUTRAL;
