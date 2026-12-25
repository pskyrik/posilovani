'use strict';

// Citáty na úvodní obrazovku: [česky, autor, zdroj, původní znění].
// Překlady jsou vlastní. Přidávejte jen citáty, u kterých je dohledaný autor i zdroj.
const QUOTES = [
  // https://www.artofmanliness.com/articles/henry-rollins-iron-and-soul/
  ...[
    ['Železo vám nikdy nelže.', 'The Iron never lies to you.'],
    ['Dvě stě liber jsou vždycky dvě stě liber.', 'But two hundred pounds is always two hundred pounds.'],
    ['V železe jsem našel svého nejlepšího přítele.', 'I have found the Iron to be my greatest friend.'],
    ['Železo je skvělý vztažný bod, díky němu vidíte věci ve správném poměru.', 'The Iron is the great reference point, the all-knowing perspective giver.'],
    ['Věřím, že když je silné tělo, má i mysl silné myšlenky.', 'I believe that when the body is strong, the mind thinks strong thoughts.'],
    ['Naučil jsem se, že nic dobrého nepřijde bez práce a bez určité dávky bolesti.', 'I learned that nothing good comes without work and a certain amount of pain.'],
    ['Železo mě naučilo, jak žít.', 'The Iron had taught me how to live.'],
    ['Síla je laskavost a citlivost.', 'Strength is kindness and sensitivity.'],
    ['Objem svalů neznamená vždycky sílu.', 'Muscle mass does not always equal strength.'],
  ].map(([cs, orig]) => [cs, 'Henry Rollins', 'esej Iron and the Soul, Details, 1994', orig]),

  // https://graciousquotes.com/quotes-with-sources/arnold-schwarzenegger/
  // https://www.goodreads.com/work/quotes/111482
  ...[
    ['Zkratky neexistují. Všechno jsou opakování, opakování, opakování.', 'Total Recall, 2012', 'There are no shortcuts — everything is reps, reps, reps.'],
    ['Sval roste díky posledním třem nebo čtyřem opakováním.', 'film Pumping Iron, 1977', 'The last three or four reps is what makes the muscle grow.'],
    ['Síla nepřichází z vítězství. Sílu ve vás budují vaše zápasy.', 'rozhovor pro The Boston Globe, 1982', 'Strength does not come from winning. Your struggles develop your strengths.'],
    ['Když si nenajdete čas a neuděláte tu práci, výsledky nepřijdou.', 'The New Encyclopedia of Modern Bodybuilding, 1998', "If you don't find the time, if you don't do the work, you don't get the results."],
    ['Pamatujte, že trénink růst podněcuje, ale skutečně rostete, když odpočíváte.', 'The New Encyclopedia of Modern Bodybuilding, 1998', 'Always keep in mind that training stimulates growth, but that actual growth takes place while you are resting.'],
    ['Představa rodí víru a víra rodí vůli.', 'The New Encyclopedia of Modern Bodybuilding, 1998', 'Vision creates faith and faith creates willpower.'],
    ['Trénink dává průchod potlačené energii, která se v nás hromadí ze stresu.', "Arnold's Bodybuilding for Men, 1981", 'Training gives us an outlet for suppressed energies created by stress.'],
  ].map(([cs, source, orig]) => [cs, 'Arnold Schwarzenegger', source, orig]),

  // https://en.wikipedia.org/wiki/Ronnie_Coleman
  ...[
    ['Každý chce být kulturista, ale nikdo nechce zvedat pekelně těžké váhy.', 'Everybody wants to be a bodybuilder, but nobody wants to lift no heavy-ass weights.'],
    ['Lehká váha, kámo!', 'Light weight, baby!'],
    ['Je to jen burák!', "Ain't nothin' but a peanut!"],
    ['Nic na tom není, stačí to udělat!', "Nothin' to it, but to do it!"],
  ].map(([cs, orig]) => [cs, 'Ronnie Coleman', 'jeho pokřiky při tréninku, podle Wikipedie', orig]),

  // https://fitnessvolt.com/33634/mr-olympia-champion-quotes/
  ...[
    ['Nejlepší cviky jsou ty staré a těžké, které nikdo nedělá rád.', 'Ronnie Coleman', 'The best exercises are the old school hard ones that no one likes to do.'],
    ['Klíčem k velkým a silným svalům je umíněně zvyšovat tréninkové váhy.', 'Lee Haney', 'The key to building massive, powerful muscles is to doggedly increase the training weights you use.'],
    ['Trénujte rozumně. Přes noc se to nestane.', 'Frank Zane', "Train in a sensible way. It's NOT going to happen overnight."],
    ['Nezáleží na tom, jak trénujete, ale že vůbec trénujete.', 'Dexter Jackson', "It's not how you train but that you do train that really matters."],
    ['Nemusíte znovu vynalézat kolo.', 'Phil Heath', "You don't need to reinvent the wheel."],
    ['Pamatujte, že v tréninku může být příliš mnoho stejně špatné jako příliš málo.', 'Arnold Schwarzenegger', 'Remember, too much can be as bad as too little when it comes to bodybuilding training.'],
  ].map(([cs, author, orig]) => [cs, author, 'výběr výroků vítězů Mr. Olympia, FitnessVolt, 2019', orig]),

  // https://fitnessvolt.com/lee-haney-stimulate-dont-annihilate/
  ['Trénujte tak, abyste svaly podnítili, ne zničili.', 'Lee Haney', 'jeho heslo, podle FitnessVolt', 'Train to stimulate, not annihilate.'],

  // https://tim.blog/2018/06/05/the-tim-ferriss-show-transcripts-dorian-yates/
  ...[
    ['Musíte svalům naložit víc, než na co jsou zvyklé, jinak se nezmění.', "You've got to give your muscles more stress than they're accustomed to, otherwise they won't change."],
    ['Když se jen loudáte po posilovně a říkáte si, co dnes budu dělat, nikam se nedostanete.', "If you just wander in the gym and think, oh, what shall I do today, you're not going to get anywhere."],
    ['Místo řečí si vezměte tužku a papír a napište to.', 'Instead of saying something, get a pen, get a piece of paper and write it down.'],
  ].map(([cs, orig]) => [cs, 'Dorian Yates', 'The Tim Ferriss Show, 2018', orig]),

  // https://www.reviewjournal.com/?p=915133, https://lifeextension.com/magazine/2006/8/report_lalanne
  ['Cvičení je král. Výživa je královna. Dejte je dohromady a máte království.', 'Jack LaLanne', 'Las Vegas Review-Journal', "Exercise is king. Nutrition is queen. Put them together and you've got a kingdom."],
  ['Staré dobré časy jsou právě teď.', 'Jack LaLanne', 'Las Vegas Review-Journal', 'The good old days are now, now, now.'],
  ['Cvičení vám dává důvod ráno vstát.', 'Jack LaLanne', 'Life Extension Magazine, 2006 (zkráceno)', 'Exercise increases your life expectancy and gives you a reason to get up in the morning.'],
  ['Cvičení prospěje i lidem po osmdesátce a devadesátce.', 'Jack LaLanne', 'Life Extension Magazine, 2006', 'Even people in their eighties and nineties can benefit from exercise.'],

  // https://www.goodreads.com/notes/9638971-strong-enough-thoughts-from-thirty-years-of-barbell-training/6376182-lou
  // https://startingstrength.com/articles/strength_conditioning_rippetoe.pdf
  ['Silné lidi je těžší zabít než slabé a obecně jsou užitečnější.', 'Mark Rippetoe', 'Strong Enough?', 'Strong people are harder to kill than weak people, and more useful in general.'],
  ['Kdo jednou zesílí, bude už vždycky silnější než předtím, i kdyby trénovat přestal.', 'Mark Rippetoe', 'článek na startingstrength.com', "Once a man gets strong, he's always stronger than he was before, even if he quits training."],
  ['Klidový tep 48 je moc hezká věc, ale zdaleka ne tak užitečná jako mrtvý tah se 184 kily.', 'Mark Rippetoe', 'článek na startingstrength.com', "A resting heart rate of 48 BPM is very cool, but it's not nearly as useful as a 405 deadlift."],

  // https://www.goodreads.com/work/quotes/27017045
  ...[
    ['Síla není údaj ani číslo. Je to postoj.', "Strength is not a data point; it's not a number. It's an attitude."],
    ['Nemáte slabou a silnou ruku, ale silnou a ještě silnější.', 'You do not have a weak arm and a strong arm—but a strong and a stronger one.'],
    ['Kettlebell je starobylá ruská zbraň proti slabosti.', 'The kettlebell is an ancient Russian weapon against weakness.'],
  ].map(([cs, orig]) => [cs, 'Pavel Tsatsouline', 'Kettlebell Simple & Sinister', orig]),

  // https://tim.blog/2017/03/16/jerzy-gregorek/
  ['Těžká rozhodnutí, lehký život. Lehká rozhodnutí, těžký život.', 'Jerzy Gregorek', 'The Tim Ferriss Show, 2017', 'Hard choices, easy life. Easy choices, hard life.'],
  // https://barrypopik.com/blog/suffer_now_and_live_the_rest_of_your_life_as_a_champion
  ['Nesnášel jsem každou minutu. Ale řekl jsem si: Dnes trp a zbytek života prožij jako šampion.', 'Muhammad Ali', 'Newsweek, 1978', "I hated every minute of it. But I said to myself, 'Suffer now, and live the rest of your life as a champion.'"],
  // https://en.wikiquote.org/wiki/Emil_Z%C3%A1topek
  ['Když nemůžeš, tak přidej!', 'Emil Zátopek', 'jeho životní heslo, podle Wikicitátů bez přesného pramene', 'Když nemůžeš, tak přidej!'],

  // https://gutenberg.org/cache/epub/65987/pg65987-images.html
  ...[
    ['Nenechte se odradit, že je pokrok zpočátku pomalý. Nic cenného se nezíská bez práce.', 'Do not be disheartened because your progress at first seems slow; nothing worth having is to be won without labour.'],
    ['Čtvrthodina poctivé práce je lepší než hodina cvičení jen na oko.', 'A quarter of an hour\'s conscientious work is better than an hour spent in "going through the motions".'],
    ['K úspěchu nevede žádná královská cesta. A bylo by moc zlé, kdyby vedla.', 'There is no royal road to success, and a very bad thing would it be if there were.'],
    ['Mohu vám jen ukázat správnou cestu. Zbytek je na vás.', 'I can only tell you what to do, only point out to you the right road. The rest lies with yourself.'],
    ['Vůle je mocný činitel lidského úspěchu i neúspěchu, možná ten nejmocnější.', 'Will-power is a mighty factor—perhaps the mightiest—in all that goes to make up the sum of human success or failure.'],
    ['Nenechte se přemoci zdánlivými potížemi. Chcete-li uspět, jděte vpřed a nikdy necouvejte.', "Don't be overcome by apparent difficulties; if you wish to succeed, go forward; never draw back."],
    ['Všichni můžete být silní.', 'You can all be strong, all enjoy the heritage which was intended for you.'],
    ['Kdo chce být zdravý, potřebuje cvičení po celý život stejně jako jídlo.', 'So long as life lasts, if an individual wants to keep healthy, exercise is just as necessary as food.'],
    ['Mozek udělá tolik co činky, a ještě víc.', 'Brain will do as much as dumb-bells, even more.'],
  ].map(([cs, orig]) => [cs, 'Eugen Sandow', 'Strength and How to Obtain It', orig]),

  // https://cts.perseids.org/read/greekLit/tlg0032/tlg002/perseus-eng2/3.12.1-3.12.8
  ['Je ostuda zestárnout z pouhé nedbalosti dřív, než člověk pozná, čím se může stát.', 'Sókratés', 'Xenofón, Vzpomínky na Sókrata 3.12 (zkráceno)', 'It is a disgrace to grow old through sheer carelessness before seeing what manner of man you may become…'],
  ['Tělo je užitečné ve všem, co lidé dělají.', 'Sókratés', 'Xenofón, Vzpomínky na Sókrata 3.12', 'For in everything that men do the body is useful.'],

  // https://github.com/standardebooks/epictetus_discourses_george-long
  ...[
    ['Teprve těžkosti ukážou, jací lidé jsou.', '1.24', 'It is circumstances (difficulties) which show what men are.'],
    ['Můžete se stát olympijským vítězem, ale bez potu to nepůjde.', '1.24', 'That you may become an Olympic conqueror; but it is not accomplished without sweat.'],
    ['Nic velkého nevznikne naráz, vždyť ani hrozen nebo fík.', '1.15', 'Nothing great is produced suddenly, since not even the grape or the fig is.'],
    ['Chcete-li si na něco zvyknout, dělejte to.', '2.18', 'Generally then if you would make anything a habit, do it.'],
    ['Nejdřív si řekněte, kým chcete být, a pak podle toho jednejte.', '3.23', 'First say to yourself who you wish to be, then do accordingly what you are doing.'],
  ].map(([cs, part, orig]) => [cs, 'Epiktétos', `Rozpravy ${part}`, orig]),

  // https://standardebooks.org/ebooks/seneca/moral-letters-to-lucilius/richard-m-gummere/text/letter-15
  ['Jsou cvičení krátká a jednoduchá, která tělo rychle unaví, a tak šetří čas.', 'Seneca', 'Listy Luciliovi 15', 'Now there are short and simple exercises which tire the body rapidly, and so save our time.'],
].map(([text, author, source, original]) => ({ text, author, source, original }));

// Vybere náhodný citát. Žádný se nezopakuje, dokud se nevystřídají všechny.
// Pořadí se pamatuje mimo záznamy o cvičení, takže se nedostane do zálohy.
function nextQuote() {
  const key = `${KEY}-citaty`;
  let seen = [];
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved)) seen = saved;
  } catch { /* bez úložiště vybíráme čistě náhodně */ }
  let left = QUOTES.filter((q) => !seen.includes(q.text));
  if (!left.length) {
    const last = seen.at(-1);
    seen = [];
    left = QUOTES.filter((q) => q.text !== last);
  }
  const quote = left[Math.floor(Math.random() * left.length)];
  try {
    localStorage.setItem(key, JSON.stringify([...seen, quote.text]));
  } catch { /* nevadí, jen se citát může zopakovat */ }
  return quote;
}
