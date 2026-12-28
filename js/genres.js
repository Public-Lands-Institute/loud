// Works out a genre, a subgenre and whether a PDF is a whole songbook, from its title and artist.
// Nothing is written into the PDF. A label chosen by hand always wins over a guess.
export const GENRES = {
  Punk: ['Hardcore', 'Folk punk', 'Pop punk', 'Classic punk', 'Riot grrrl'],
  Folk: ['Fingerstyle', 'Singer-songwriter', 'Traditional', 'Folk rock'],
  Blues: ['Acoustic blues', 'Electric blues'],
  Bluegrass: ['Old-time', 'Fiddle tunes'],
  Country: ['Classic country', 'Outlaw country'],
  Rock: ['Grunge', 'Classic rock', 'Alternative', 'Acoustic rock'],
  Pop: ['Contemporary pop', 'Soul'],
  Classical: ['Studies', 'Baroque', 'Classical era', 'Romantic', 'Modern'],
  Flamenco: ['Traditional', 'Rumba'],
  Jazz: ['Standards', 'Gypsy jazz', 'Bossa nova'],
};
// Checked from the top, so the most telling words come first.
const RULES = [
  [/violent femmes|blister in the sun|against me!|\bajj\b/, 'Punk', 'Folk punk'],
  [/descendents|subhumans|minor threat|black flag|circle jerks|bad brains|adolescents|\bcrass\b|suicidal tendencies/, 'Punk', 'Hardcore'],
  [/green day|blink.?182|paramore|sum 41|the offspring|avril lavigne|fall out boy|my chemical romance|linda lindas|new found glory|jimmy eat world/, 'Punk', 'Pop punk'],
  [/bikini kill|bratmobile|sleater.?kinney/, 'Punk', 'Riot grrrl'],
  [/ramones|the clash|sex pistols|misfits|dead kennedys|buzzcocks|joan jett|runaways|rancid|bad religion|social distortion/, 'Punk', 'Classic punk'],
  [/nirvana|\bhole\b|soundgarden|pearl jam|alice in chains|mudhoney|\bl7\b|stone temple pilots/, 'Rock', 'Grunge'],
  [/carcassi|giuliani|carulli|aguado|\bcoste\b|\b(etudes?|estudios?|studies)\b/, 'Classical', 'Studies'],
  [/entre dos aguas|\brumba\b|gipsy kings/, 'Flamenco', 'Rumba'],
  [/flamenco|paco de lucia|sabicas|malaguena|solea\b|bulerias|alegrias|\btangos\b|farruca/, 'Flamenco', 'Traditional'],
  [/villa.?lobos|\bbrouwer\b|\bponce\b|barrios|lauro|rodrigo|castelnuovo/, 'Classical', 'Modern'],
  [/tarrega|lagrima|adelita|recuerdos de la alhambra|capricho arabe|albeniz|granados|\bmertz\b|chopin|schubert|spanish romance|romanza|romance (de amor|anonimo)/, 'Classical', 'Romantic'],
  [/\bbach\b|pachelbel|vivaldi|scarlatti|\bweiss\b|gaspar sanz|de visee|handel/, 'Classical', 'Baroque'],
  [/fernando sor\b|^sor\b|\bsor\b.*\bop\b|\bop\b.*\bsor\b|diabelli|mozart|beethoven|haydn|ode to joy/, 'Classical', 'Classical era'],
  [/django|minor swing|nuages/, 'Jazz', 'Gypsy jazz'],
  [/jobim|gilberto|ipanema|bossa/, 'Jazz', 'Bossa nova'],
  [/autumn leaves|joe pass|wes montgomery|gershwin|all the things you are|misty\b|ellington|summertime/, 'Jazz', 'Standards'],
  [/robert johnson|broonzy|mississippi john hurt|lightnin|blind (blake|willie|lemon)|reverend gary|skip james|son house|lead ?belly|\bhey,? hey\b|before you accuse/, 'Blues', 'Acoustic blues'],
  [/b\.? ?b\.? king|muddy waters|stevie ray|albert king|buddy guy|john lee hooker|\bblues\b/, 'Blues', 'Electric blues'],
  [/whiske?y before breakfast|blackberry blossom|salt creek|billy in the lowground|fiddle|soldier.?s joy|\breel\b|\bjig\b/, 'Bluegrass', 'Fiddle tunes'],
  [/carter family|wildwood flower|shady grove|doc watson|bill monroe|flatt|scruggs|stanley brothers|tony rice|norman blake|billy strings|bluegrass|boil (them|em) cabbage/, 'Bluegrass', 'Old-time'],
  [/cotten|freight train|leo kottke|john fahey|merle travis|chet atkins|tommy emmanuel|nick drake|bert jansch/, 'Folk', 'Fingerstyle'],
  [/greensleeves|\btraditional\b|shenandoah|scarborough fair|amazing grace|house of the rising sun|danny boy/, 'Folk', 'Traditional'],
  [/grateful dead|crosby|\bbyrds\b|fleetwood mac|landslide|simon (and|&) garfunkel|mumford|jethro tull/, 'Folk', 'Folk rock'],
  [/john prine|cat stevens|yusuf|tracy chapman|bob dylan|joni mitchell|james taylor|leonard cohen|jim croce|gordon lightfoot|townes van zandt|john denver|paul simon|joan baez|woody guthrie|iron ?(&|and) ?wine|gillian welch/, 'Folk', 'Singer-songwriter'],
  [/willie nelson|waylon|merle haggard|kristofferson|sturgill|tyler childers|chris stapleton/, 'Country', 'Outlaw country'],
  [/johnny cash|hank williams|dolly parton|patsy cline|george jones|loretta lynn/, 'Country', 'Classic country'],
  [/radiohead|jeff buckley|nirvana|pearl jam|\br\.?e\.?m\b|pixies|smashing pumpkins|elliott smith|wilco|red hot chili|foo fighters|oasis|the cure|the smiths|alice in chains/, 'Rock', 'Alternative'],
  [/beatles|led zeppelin|rolling stones|pink floyd|\beagles\b|neil young|david bowie|\bqueen\b|the who\b|jimi hendrix|eric clapton|tom petty|\bkansas\b|dire straits|creedence|\bcream\b|allman|lennon|mccartney|george harrison/, 'Rock', 'Classic rock'],
  [/bill withers|otis redding|marvin gaye|stevie wonder|al green|sam cooke/, 'Pop', 'Soul'],
  [/billie eilish|taylor swift|ed sheeran|adele|coldplay|john mayer|harry styles|olivia rodrigo|lana del rey|what was i made for/, 'Pop', 'Contemporary pop'],
];
const BOOKS = /\b(songbook|method|anthology|collection|complete|album|studies|etudes|estudios|\d+ (pieces|songs|studies|etudes))\b/;
const plain = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function guess({ title = '', artist = '', pages = 1 }) {
  const text = plain(`${artist} ${title}`), hit = RULES.find(([r]) => r.test(text) || r.test(plain(title)));
  // One song is rarely longer than a couple of dozen pages.
  return { genre: hit ? hit[1] : '', sub: hit ? hit[2] : '', book: pages >= 25 || (pages >= 12 && BOOKS.test(text)) };
}
export function labels(song) {
  const g = guess(song), own = typeof song.genre === 'string';
  return { genre: own ? song.genre : g.genre, sub: typeof song.sub === 'string' ? song.sub : own && song.genre !== g.genre ? '' : g.sub, book: typeof song.book === 'boolean' ? song.book : g.book };
}
