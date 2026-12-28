/** Demonstration menu for Albatros. Fictional descriptions and ILLUSTRATIVE prices (not the restaurant's real prices). */
export type StationKey = 'BAR' | 'KITCHEN';
export interface SeedModifierGroup { name: string; required?: boolean; min?: number; max?: number; options: { name: string; price: number }[] }
export interface SeedProduct {
  key: string; name: string; category: string; station: StationKey; price: number; promo?: number; desc: string;
  allergens?: string[]; portion?: string; tags?: string[]; prep?: number; popularity: number; hue: number; icon: string;
  modifiers?: SeedModifierGroup[]; recommends?: string[]; notOnBeach?: boolean;
}

export const CATEGORIES: { key: string; name: string; icon: string }[] = [
  { key: 'mic-dejun', name: 'Mic dejun', icon: 'egg-fried' },
  { key: 'aperitive', name: 'Aperitive', icon: 'utensils' },
  { key: 'salate', name: 'Salate', icon: 'salad' },
  { key: 'pizza', name: 'Pizza', icon: 'pizza' },
  { key: 'burgeri', name: 'Burgeri', icon: 'hamburger' },
  { key: 'peste', name: 'Preparate din pește', icon: 'fish' },
  { key: 'gratar', name: 'Preparate la grătar', icon: 'flame' },
  { key: 'garnituri', name: 'Garnituri', icon: 'utensils-crossed' },
  { key: 'deserturi', name: 'Deserturi', icon: 'cake-slice' },
  { key: 'bere', name: 'Bere', icon: 'beer' },
  { key: 'cocktailuri', name: 'Cocktailuri', icon: 'martini' },
  { key: 'racoritoare', name: 'Băuturi răcoritoare', icon: 'cup-soda' },
  { key: 'cafea', name: 'Cafea', icon: 'coffee' },
];

const SIZE_BEER: SeedModifierGroup = { name: 'Mărime', required: true, min: 1, max: 1, options: [{ name: '0,3 l', price: -300 }, { name: '0,5 l', price: 0 }] };
const ICE: SeedModifierGroup = { name: 'Gheață', max: 1, options: [{ name: 'Cu gheață', price: 0 }, { name: 'Fără gheață', price: 0 }] };
const SAUCE: SeedModifierGroup = { name: 'Sos', max: 2, options: [{ name: 'Ketchup', price: 0 }, { name: 'Maioneză', price: 0 }, { name: 'Sos de usturoi', price: 200 }, { name: 'Sos BBQ', price: 200 }] };
const DONENESS: SeedModifierGroup = { name: 'Preparare', required: true, min: 1, max: 1, options: [{ name: 'Medium', price: 0 }, { name: 'Well done', price: 0 }] };
const EXTRA_PIZZA: SeedModifierGroup = { name: 'Extra topping', max: 3, options: [{ name: 'Extra mozzarella', price: 600 }, { name: 'Prosciutto', price: 800 }, { name: 'Măsline', price: 300 }, { name: 'Ardei iute', price: 200 }] };
const MILK: SeedModifierGroup = { name: 'Lapte', max: 1, options: [{ name: 'Lapte normal', price: 0 }, { name: 'Lapte de ovăz', price: 300 }, { name: 'Fără lactoză', price: 200 }] };

export const PRODUCTS: SeedProduct[] = [
  // Mic dejun
  { key: 'omleta', name: 'Omletă țărănească', category: 'mic-dejun', station: 'KITCHEN', price: 2400, desc: 'Trei ouă, cașcaval afumat, bacon crocant, ceapă verde și roșii cherry, servită cu pâine prăjită.', allergens: ['oua', 'lactoza', 'gluten'], portion: '300 g', prep: 12, popularity: 3, hue: 42, icon: 'egg-fried', notOnBeach: true },
  { key: 'clatite-dulceata', name: 'Clătite cu dulceață de casă', category: 'mic-dejun', station: 'KITCHEN', price: 1900, desc: 'Trei clătite pufoase cu dulceață de caise sau vișine, pudrate cu zahăr.', allergens: ['gluten', 'oua', 'lactoza'], portion: '3 buc', prep: 10, popularity: 3, hue: 30, icon: 'croissant' },
  { key: 'englezesc', name: 'Mic dejun englezesc', category: 'mic-dejun', station: 'KITCHEN', price: 3400, desc: 'Ouă ochiuri, cârnăciori, bacon, fasole la cuptor, ciuperci sautate și roșii coapte.', allergens: ['oua', 'gluten'], portion: '450 g', prep: 15, popularity: 2, hue: 25, icon: 'utensils', notOnBeach: true },
  { key: 'granola', name: 'Iaurt grecesc cu granola și fructe', category: 'mic-dejun', station: 'BAR', price: 2100, desc: 'Iaurt cremos, granola crocantă cu miere, fructe de sezon și semințe de chia.', allergens: ['lactoza', 'nuci', 'gluten'], portion: '280 g', prep: 5, popularity: 3, tags: ['VEGETARIAN'], hue: 200, icon: 'milk' },
  // Aperitive
  { key: 'platou-pescaresc', name: 'Platou pescăresc Albatros', category: 'aperitive', station: 'KITCHEN', price: 6200, desc: 'Icre de crap, salată de pește afumat, chifteluțe de pește, măsline și pâine prăjită. Perfect pentru două persoane.', allergens: ['peste', 'gluten', 'oua'], portion: '550 g', prep: 15, popularity: 3, tags: ['RECOMMENDED'], hue: 210, icon: 'fish' },
  { key: 'zacusca', name: 'Zacuscă de casă cu pâine prăjită', category: 'aperitive', station: 'KITCHEN', price: 1800, desc: 'Rețetă tradițională de vinete și ardei copți, servită cu pâine rumenită.', allergens: ['gluten'], portion: '200 g', prep: 6, popularity: 2, tags: ['VEGETARIAN'], hue: 10, icon: 'cooking-pot' },
  { key: 'bruschete', name: 'Bruschete cu roșii și busuioc', category: 'aperitive', station: 'KITCHEN', price: 2200, desc: 'Pâine ciabatta cu roșii proaspete, usturoi, ulei de măsline extravirgin și busuioc.', allergens: ['gluten'], portion: '4 buc', prep: 8, popularity: 4, tags: ['VEGETARIAN'], hue: 5, icon: 'wheat' },
  { key: 'calamar', name: 'Inele de calamar pane', category: 'aperitive', station: 'KITCHEN', price: 3600, desc: 'Inele de calamar în crustă crocantă, servite cu sos tartar și lămâie.', allergens: ['moluste', 'gluten', 'oua'], portion: '250 g', prep: 12, popularity: 4, tags: ['POPULAR'], hue: 38, icon: 'shell', recommends: ['bere-draft', 'limonada-menta'] },
  { key: 'salata-icre', name: 'Salată de icre de crap', category: 'aperitive', station: 'KITCHEN', price: 1900, desc: 'Icre de crap bătute manual cu ulei și lămâie, cu ceapă roșie și pâine prăjită.', allergens: ['peste', 'gluten'], portion: '150 g', prep: 5, popularity: 3, hue: 28, icon: 'fish-symbol' },
  // Salate
  { key: 'caesar', name: 'Salată Caesar', category: 'salate', station: 'KITCHEN', price: 3600, desc: 'Piept de pui la grătar, salată romană, crutoane, parmezan și dressing Caesar.', allergens: ['gluten', 'lactoza', 'oua', 'peste'], portion: '380 g', prep: 12, popularity: 5, tags: ['POPULAR'], hue: 95, icon: 'salad', recommends: ['limonada-menta', 'apa'] },
  { key: 'greceasca', name: 'Salată grecească', category: 'salate', station: 'KITCHEN', price: 3000, desc: 'Roșii, castraveți, ardei, ceapă roșie, măsline Kalamata și feta cu oregano.', allergens: ['lactoza'], portion: '350 g', prep: 8, popularity: 4, tags: ['VEGETARIAN'], hue: 150, icon: 'salad' },
  { key: 'salata-ton', name: 'Salată cu ton', category: 'salate', station: 'KITCHEN', price: 3400, desc: 'Mix de salate, ton, ou fiert, porumb, roșii cherry și dressing de lămâie.', allergens: ['peste', 'oua'], portion: '360 g', prep: 8, popularity: 3, hue: 120, icon: 'salad' },
  { key: 'salata-pepene', name: 'Salată de vară cu pepene și feta', category: 'salate', station: 'KITCHEN', price: 2800, desc: 'Pepene roșu rece, feta, mentă proaspătă și un strop de lime. Răcoritoare în zilele toride.', allergens: ['lactoza'], portion: '320 g', prep: 6, popularity: 4, tags: ['NEW', 'VEGETARIAN'], hue: 340, icon: 'cherry' },
  // Pizza
  { key: 'margherita', name: 'Pizza Margherita', category: 'pizza', station: 'KITCHEN', price: 3200, desc: 'Sos de roșii San Marzano, mozzarella fior di latte și busuioc proaspăt. Blat subțire copt pe vatră.', allergens: ['gluten', 'lactoza'], portion: '32 cm', prep: 15, popularity: 6, tags: ['POPULAR', 'VEGETARIAN'], hue: 8, icon: 'pizza', modifiers: [EXTRA_PIZZA], recommends: ['bere-draft', 'cola'] },
  { key: 'quattro', name: 'Pizza Quattro Formaggi', category: 'pizza', station: 'KITCHEN', price: 4200, desc: 'Mozzarella, gorgonzola, parmezan și brânză de capră. Pentru iubitorii de brânzeturi.', allergens: ['gluten', 'lactoza'], portion: '32 cm', prep: 15, popularity: 3, tags: ['VEGETARIAN'], hue: 45, icon: 'pizza', modifiers: [EXTRA_PIZZA] },
  { key: 'prosciutto', name: 'Pizza Prosciutto e Funghi', category: 'pizza', station: 'KITCHEN', price: 4100, desc: 'Sos de roșii, mozzarella, șuncă și ciuperci proaspete.', allergens: ['gluten', 'lactoza'], portion: '32 cm', prep: 15, popularity: 4, hue: 15, icon: 'pizza', modifiers: [EXTRA_PIZZA] },
  { key: 'diavola', name: 'Pizza Diavola', category: 'pizza', station: 'KITCHEN', price: 4300, desc: 'Salam picant, mozzarella, ardei iute și miere de ardei. Pentru curajoși.', allergens: ['gluten', 'lactoza'], portion: '32 cm', prep: 15, popularity: 3, tags: ['SPICY'], hue: 0, icon: 'pizza', modifiers: [EXTRA_PIZZA] },
  { key: 'pizza-albatros', name: 'Pizza Albatros', category: 'pizza', station: 'KITCHEN', price: 4600, desc: 'Creveți, ton, ceapă roșie, măsline și lămâie. Pizza casei, cu arome de mare.', allergens: ['gluten', 'lactoza', 'crustacee', 'peste'], portion: '32 cm', prep: 16, popularity: 4, tags: ['RECOMMENDED'], hue: 195, icon: 'pizza', modifiers: [EXTRA_PIZZA], recommends: ['aperol', 'bere-draft'] },
  // Burgeri
  { key: 'burger-albatros', name: 'Burger Albatros', category: 'burgeri', station: 'KITCHEN', price: 4400, desc: 'Vită 200 g, cheddar maturat, bacon, ceapă caramelizată, sos special și chiflă brioche. Cu cartofi prăjiți.', allergens: ['gluten', 'lactoza', 'oua', 'susan'], portion: '420 g', prep: 18, popularity: 6, tags: ['RECOMMENDED', 'POPULAR'], hue: 22, icon: 'hamburger', modifiers: [DONENESS, SAUCE], recommends: ['cartofi-prajiti', 'bere-draft', 'cola'] },
  { key: 'cheeseburger', name: 'Cheeseburger clasic', category: 'burgeri', station: 'KITCHEN', price: 3600, desc: 'Vită 150 g, cheddar, castraveți murați, roșii, salată și sos burger. Cu cartofi prăjiți.', allergens: ['gluten', 'lactoza', 'oua', 'susan'], portion: '350 g', prep: 15, popularity: 4, hue: 32, icon: 'hamburger', modifiers: [DONENESS, SAUCE], recommends: ['cartofi-prajiti', 'cola'] },
  { key: 'burger-pui', name: 'Burger de pui crispy', category: 'burgeri', station: 'KITCHEN', price: 3800, desc: 'Piept de pui în crustă crocantă, coleslaw, castraveți și sos de usturoi. Cu cartofi prăjiți.', allergens: ['gluten', 'oua', 'lactoza', 'mustar'], portion: '380 g', prep: 15, popularity: 4, hue: 40, icon: 'hamburger', modifiers: [SAUCE], recommends: ['cartofi-prajiti', 'limonada-menta'] },
  { key: 'burger-veg', name: 'Burger vegetarian', category: 'burgeri', station: 'KITCHEN', price: 3500, desc: 'Chiftea de năut și sfeclă, avocado, roșii, rucola și sos de iaurt cu mentă.', allergens: ['gluten', 'lactoza', 'susan'], portion: '340 g', prep: 15, popularity: 2, tags: ['VEGETARIAN'], hue: 300, icon: 'hamburger', modifiers: [SAUCE] },
  // Pește
  { key: 'crap-gratar', name: 'Crap la grătar', category: 'peste', station: 'KITCHEN', price: 4800, desc: 'File de crap din Dunăre la grătar, cu mujdei de usturoi și mămăligă. Specialitatea locului.', allergens: ['peste'], portion: '350 g', prep: 25, popularity: 5, tags: ['RECOMMENDED'], hue: 205, icon: 'fish', recommends: ['mamaliga', 'mujdei', 'bere-draft'] },
  { key: 'saramura', name: 'Saramură de pește', category: 'peste', station: 'KITCHEN', price: 5200, desc: 'Crap la jar cu saramură fierbinte de roșii, ardei copți și usturoi. Rețetă pescărească autentică.', allergens: ['peste'], portion: '450 g', prep: 30, popularity: 4, tags: ['RECOMMENDED'], hue: 12, icon: 'cooking-pot', recommends: ['mamaliga', 'mujdei'], notOnBeach: true },
  { key: 'salau', name: 'Șalău pane', category: 'peste', station: 'KITCHEN', price: 4600, desc: 'File de șalău în crustă aurie, servit cu lămâie și sos tartar.', allergens: ['peste', 'gluten', 'oua'], portion: '300 g', prep: 18, popularity: 3, hue: 48, icon: 'fish-symbol', recommends: ['cartofi-prajiti'] },
  { key: 'somon', name: 'Somon la grătar', category: 'peste', station: 'KITCHEN', price: 6400, desc: 'File de somon la grătar cu unt de lămâie și legume la grătar.', allergens: ['peste', 'lactoza'], portion: '320 g', prep: 18, popularity: 3, hue: 15, icon: 'fish', recommends: ['legume-gratar', 'vin-nu'] },
  { key: 'plachie', name: 'Plachie de crap', category: 'peste', station: 'KITCHEN', price: 4500, desc: 'Crap gătit lent cu ceapă multă, roșii, vin alb și lămâie. Se servește cu mămăligă.', allergens: ['peste', 'sulfiti'], portion: '400 g', prep: 25, popularity: 2, hue: 35, icon: 'soup', notOnBeach: true },
  // Grătar
  { key: 'mici', name: 'Mici (3 buc.)', category: 'gratar', station: 'KITCHEN', price: 2100, desc: 'Mici de casă din amestec de vită și porc, cu muștar și pâine. Clasicul verii.', allergens: ['gluten', 'mustar'], portion: '3 buc / 180 g', prep: 14, popularity: 6, tags: ['POPULAR'], hue: 20, icon: 'flame', recommends: ['cartofi-prajiti', 'bere-draft'] },
  { key: 'ceafa', name: 'Ceafă de porc la grătar', category: 'gratar', station: 'KITCHEN', price: 3800, desc: 'Ceafă de porc marinată 24 h, la grătar, cu salată de varză.', portion: '300 g', prep: 18, popularity: 4, hue: 18, icon: 'beef', recommends: ['cartofi-prajiti', 'mujdei'] },
  { key: 'piept-pui', name: 'Piept de pui la grătar', category: 'gratar', station: 'KITCHEN', price: 3400, desc: 'Piept de pui marinat cu ierburi, la grătar, cu legume proaspete.', portion: '280 g', prep: 15, popularity: 4, hue: 50, icon: 'drumstick', recommends: ['orez', 'legume-gratar'] },
  { key: 'frigarui', name: 'Frigărui mixte', category: 'gratar', station: 'KITCHEN', price: 4400, desc: 'Frigărui de pui, porc, ardei și ceapă, cu sos de usturoi.', portion: '350 g', prep: 20, popularity: 3, hue: 28, icon: 'flame' },
  { key: 'coaste', name: 'Coaste de porc BBQ', category: 'gratar', station: 'KITCHEN', price: 5600, desc: 'Coaste gătite lent, glazurate cu sos BBQ afumat. Se desprind de pe os.', allergens: ['mustar', 'soia'], portion: '500 g', prep: 22, popularity: 3, hue: 12, icon: 'ham', notOnBeach: true, recommends: ['cartofi-copti', 'bere-ipa'] },
  // Garnituri
  { key: 'cartofi-prajiti', name: 'Cartofi prăjiți', category: 'garnituri', station: 'KITCHEN', price: 1400, desc: 'Cartofi proaspeți tăiați în casă, crocanți, cu sare de mare.', portion: '200 g', prep: 8, popularity: 7, tags: ['POPULAR', 'VEGETARIAN'], hue: 45, icon: 'utensils-crossed', modifiers: [SAUCE] },
  { key: 'cartofi-copti', name: 'Cartofi copți cu rozmarin', category: 'garnituri', station: 'KITCHEN', price: 1500, desc: 'Cartofi noi copți cu rozmarin, usturoi și ulei de măsline.', portion: '200 g', prep: 10, popularity: 3, tags: ['VEGETARIAN'], hue: 38, icon: 'leaf' },
  { key: 'mamaliga', name: 'Mămăligă cu brânză și smântână', category: 'garnituri', station: 'KITCHEN', price: 1600, desc: 'Mămăligă fierbinte cu brânză de burduf și smântână.', allergens: ['lactoza'], portion: '250 g', prep: 8, popularity: 4, tags: ['VEGETARIAN'], hue: 48, icon: 'wheat' },
  { key: 'legume-gratar', name: 'Legume la grătar', category: 'garnituri', station: 'KITCHEN', price: 1800, desc: 'Dovlecel, vinete, ardei și ciuperci la grătar cu ulei de măsline.', portion: '220 g', prep: 10, popularity: 3, tags: ['VEGETARIAN'], hue: 110, icon: 'carrot' },
  { key: 'orez', name: 'Orez cu legume', category: 'garnituri', station: 'KITCHEN', price: 1300, desc: 'Orez basmati cu morcov, mazăre și porumb.', portion: '200 g', prep: 6, popularity: 2, tags: ['VEGETARIAN'], hue: 60, icon: 'wheat' },
  { key: 'mujdei', name: 'Mujdei de usturoi', category: 'garnituri', station: 'KITCHEN', price: 500, desc: 'Mujdei proaspăt, pregătit zilnic.', portion: '50 g', prep: 2, popularity: 4, tags: ['VEGETARIAN'], hue: 70, icon: 'sprout' },
  // Deserturi
  { key: 'papanasi', name: 'Papanași', category: 'deserturi', station: 'KITCHEN', price: 2600, desc: 'Papanași prăjiți cu brânză de vaci, smântână și dulceață de afine. Desertul care se termină primul.', allergens: ['gluten', 'lactoza', 'oua'], portion: '2 buc / 300 g', prep: 15, popularity: 6, tags: ['RECOMMENDED', 'POPULAR', 'VEGETARIAN'], hue: 330, icon: 'donut', recommends: ['cappuccino', 'espresso'] },
  { key: 'tiramisu', name: 'Tiramisu', category: 'deserturi', station: 'KITCHEN', price: 2400, desc: 'Mascarpone, pișcoturi însiropate în espresso și cacao.', allergens: ['gluten', 'lactoza', 'oua'], portion: '180 g', prep: 5, popularity: 3, tags: ['VEGETARIAN'], hue: 25, icon: 'cake-slice', recommends: ['espresso'] },
  { key: 'inghetata', name: 'Înghețată (3 cupe)', category: 'deserturi', station: 'BAR', price: 1800, desc: 'Vanilie, ciocolată, căpșuni, fistic sau lămâie. Alegeți trei cupe.', allergens: ['lactoza', 'nuci'], portion: '3 cupe', prep: 4, popularity: 5, tags: ['POPULAR', 'VEGETARIAN'], hue: 320, icon: 'ice-cream-cone', modifiers: [{ name: 'Arome', required: true, min: 1, max: 3, options: [{ name: 'Vanilie', price: 0 }, { name: 'Ciocolată', price: 0 }, { name: 'Căpșuni', price: 0 }, { name: 'Fistic', price: 0 }, { name: 'Lămâie', price: 0 }] }] },
  { key: 'clatite-ciocolata', name: 'Clătite cu ciocolată și banane', category: 'deserturi', station: 'KITCHEN', price: 2000, desc: 'Clătite cu cremă de ciocolată, banane și frișcă.', allergens: ['gluten', 'lactoza', 'oua', 'nuci'], portion: '3 buc', prep: 10, popularity: 3, tags: ['VEGETARIAN'], hue: 28, icon: 'dessert' },
  { key: 'placinta-mere', name: 'Plăcintă cu mere și scorțișoară', category: 'deserturi', station: 'KITCHEN', price: 1700, desc: 'Plăcintă caldă cu mere, scorțișoară și o cupă de înghețată de vanilie.', allergens: ['gluten', 'lactoza', 'oua'], portion: '220 g', prep: 8, popularity: 2, tags: ['VEGETARIAN'], hue: 36, icon: 'apple' },
  // Bere
  { key: 'bere-draft', name: 'Bere la draft', category: 'bere', station: 'BAR', price: 1300, desc: 'Bere blondă la halbă, rece ca gheața. 0,5 l sau 0,3 l.', allergens: ['gluten'], portion: '0,5 l', prep: 2, popularity: 9, tags: ['POPULAR'], hue: 42, icon: 'beer', modifiers: [SIZE_BEER], recommends: ['mici', 'cartofi-prajiti'] },
  { key: 'bere-ipa', name: 'Bere artizanală IPA', category: 'bere', station: 'BAR', price: 1800, desc: 'IPA românească, aromată, cu note citrice. Sticlă 0,33 l.', allergens: ['gluten'], portion: '0,33 l', prep: 2, popularity: 3, tags: ['NEW'], hue: 35, icon: 'hop' },
  { key: 'bere-fara', name: 'Bere fără alcool', category: 'bere', station: 'BAR', price: 1300, desc: 'Bere blondă fără alcool, 0,33 l.', allergens: ['gluten'], portion: '0,33 l', prep: 2, popularity: 3, hue: 48, icon: 'beer-off' },
  { key: 'radler', name: 'Radler cu lămâie', category: 'bere', station: 'BAR', price: 1300, desc: 'Bere cu limonadă, 2% alcool, perfect pentru plajă.', allergens: ['gluten'], portion: '0,5 l', prep: 2, popularity: 4, hue: 55, icon: 'citrus' },
  // Cocktailuri
  { key: 'aperol', name: 'Aperol Spritz', category: 'cocktailuri', station: 'BAR', price: 3200, desc: 'Aperol, prosecco, apă minerală și o felie de portocală. Apusul într-un pahar.', allergens: ['sulfiti'], portion: '300 ml', prep: 4, popularity: 7, tags: ['RECOMMENDED', 'POPULAR'], hue: 20, icon: 'wine' },
  { key: 'mojito', name: 'Mojito', category: 'cocktailuri', station: 'BAR', price: 3000, desc: 'Rom alb, lime, mentă proaspătă, zahăr brun și sifon.', portion: '350 ml', prep: 5, popularity: 5, tags: ['POPULAR'], hue: 140, icon: 'leaf', modifiers: [{ name: 'Variantă', max: 1, options: [{ name: 'Clasic', price: 0 }, { name: 'Căpșuni', price: 200 }, { name: 'Fără alcool (Virgin)', price: -500 }] }] },
  { key: 'hugo', name: 'Hugo', category: 'cocktailuri', station: 'BAR', price: 3000, desc: 'Prosecco, sirop de soc, mentă și lime.', allergens: ['sulfiti'], portion: '300 ml', prep: 4, popularity: 4, hue: 100, icon: 'sparkles' },
  { key: 'gin-tonic', name: 'Gin Tonic', category: 'cocktailuri', station: 'BAR', price: 3400, desc: 'Gin premium, apă tonică, castravete și piper roz.', portion: '350 ml', prep: 3, popularity: 4, hue: 180, icon: 'martini' },
  { key: 'daiquiri', name: 'Frozen Daiquiri cu căpșuni', category: 'cocktailuri', station: 'BAR', price: 3300, desc: 'Rom, căpșuni, lime și gheață pisată. Răcoros și fructat.', portion: '350 ml', prep: 5, popularity: 3, hue: 350, icon: 'cherry' },
  // Răcoritoare
  { key: 'limonada-menta', name: 'Limonadă cu mentă', category: 'racoritoare', station: 'BAR', price: 1600, desc: 'Lămâi proaspete, mentă, miere și gheață. Un litru de răcoare.', portion: '1 l', prep: 4, popularity: 8, tags: ['RECOMMENDED', 'POPULAR'], hue: 85, icon: 'citrus', modifiers: [ICE] },
  { key: 'limonada-fructe', name: 'Limonadă cu fructe de pădure', category: 'racoritoare', station: 'BAR', price: 1800, desc: 'Lămâi, zmeură, afine și mure, cu gheață.', portion: '1 l', prep: 4, popularity: 4, hue: 320, icon: 'grape', modifiers: [ICE] },
  { key: 'apa', name: 'Apă minerală / plată', category: 'racoritoare', station: 'BAR', price: 800, desc: 'Apă minerală sau plată, sticlă 0,5 l.', portion: '0,5 l', prep: 1, popularity: 8, hue: 200, icon: 'glass-water', modifiers: [{ name: 'Tip', required: true, min: 1, max: 1, options: [{ name: 'Plată', price: 0 }, { name: 'Minerală', price: 0 }] }] },
  { key: 'cola', name: 'Coca-Cola / Fanta / Sprite', category: 'racoritoare', station: 'BAR', price: 1000, desc: 'Băutură carbogazoasă, sticlă 0,33 l.', portion: '0,33 l', prep: 1, popularity: 7, tags: ['POPULAR'], hue: 355, icon: 'cup-soda', modifiers: [{ name: 'Sortiment', required: true, min: 1, max: 1, options: [{ name: 'Coca-Cola', price: 0 }, { name: 'Coca-Cola Zero', price: 0 }, { name: 'Fanta', price: 0 }, { name: 'Sprite', price: 0 }] }] },
  { key: 'fresh', name: 'Fresh de portocale', category: 'racoritoare', station: 'BAR', price: 1800, desc: 'Portocale stoarse pe loc, 400 ml.', portion: '400 ml', prep: 3, popularity: 4, hue: 30, icon: 'citrus' },
  { key: 'ice-tea', name: 'Ice tea de casă cu piersici', category: 'racoritoare', station: 'BAR', price: 1200, desc: 'Ceai negru răcit, piersici și lămâie.', portion: '400 ml', prep: 2, popularity: 4, hue: 25, icon: 'cup-soda' },
  // Cafea
  { key: 'espresso', name: 'Espresso', category: 'cafea', station: 'BAR', price: 900, desc: 'Espresso din boabe 100% arabica, prăjite local.', portion: '30 ml', prep: 2, popularity: 6, hue: 25, icon: 'coffee' },
  { key: 'cappuccino', name: 'Cappuccino', category: 'cafea', station: 'BAR', price: 1400, desc: 'Espresso cu lapte cremos și spumă fină.', allergens: ['lactoza'], portion: '180 ml', prep: 3, popularity: 5, tags: ['POPULAR'], hue: 28, icon: 'coffee', modifiers: [MILK] },
  { key: 'latte', name: 'Latte macchiato', category: 'cafea', station: 'BAR', price: 1500, desc: 'Lapte cald cu spumă și un shot de espresso.', allergens: ['lactoza'], portion: '300 ml', prep: 3, popularity: 3, hue: 32, icon: 'milk', modifiers: [MILK] },
  { key: 'frappe', name: 'Cafea frappe', category: 'cafea', station: 'BAR', price: 1600, desc: 'Cafea rece, spumoasă, cu gheață și lapte. Pentru plajă.', allergens: ['lactoza'], portion: '350 ml', prep: 3, popularity: 5, hue: 30, icon: 'coffee', modifiers: [MILK] },
  { key: 'ceai', name: 'Ceai', category: 'cafea', station: 'BAR', price: 1000, desc: 'Ceai de fructe, mentă, mușețel sau negru.', portion: '300 ml', prep: 3, popularity: 2, hue: 90, icon: 'coffee' },
];

export const DEMO_STAFF = [
  { email: 'owner@albatros.demo', name: 'Proprietar Albatros', role: 'OWNER' as const },
  { email: 'manager@albatros.demo', name: 'Andrei Manager', role: 'MANAGER' as const },
  { email: 'ospatar@albatros.demo', name: 'Ioana Ospătar', role: 'WAITER' as const },
  { email: 'bar@albatros.demo', name: 'Mihai Barman', role: 'BARTENDER' as const },
  { email: 'bucatarie@albatros.demo', name: 'Radu Bucătar', role: 'KITCHEN' as const },
  { email: 'livrator@albatros.demo', name: 'Vlad Livrator', role: 'RUNNER' as const },
];
export const PLATFORM_ADMIN = { email: 'platform@albatros.demo', name: 'Administrator platformă' };
