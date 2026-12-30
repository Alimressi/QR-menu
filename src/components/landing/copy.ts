// Every word on the front page, in the three languages Baku does business in.
//
// Azerbaijani first and by default: it is what the address opens in, and what a
// restaurant owner reads before deciding whether to write.

export const LANGS = ["az", "ru", "en"] as const;
export type Lang = (typeof LANGS)[number];

export const isLang = (value: string | null): value is Lang =>
  value !== null && (LANGS as readonly string[]).includes(value);

/** Paper menu: a heading, then groups of [dish, price]. */
type Sheet = { title: string; groups: Array<{ name: string; rows: Array<[string, string]> }> };

type Copy = {
  title: string;
  lead: string;
  write: string;
  demo: string;
  pointCamera: string;
  tapCode: string;
  opening: string;
  /** What is further down, at the foot of the first screen. */
  below: string;
  opens: string;
  opensNote: string;
  looks: string;
  looksNote: string;
  green: string;
  red: string;
  light: string;
  photos: string;
  photosNote: string;
  price: string;
  priceNote: string;
  tryIt: string;
  less: string;
  more: string;
  ordering: string;
  sheet: Sheet;
  dish: [string, string];
  how: string;
  steps: Array<[string, string]>;
  sites: string;
  sitesNote: string;
  /** One page, a company, a shop: what each stop of the camera shows. */
  levels: Array<[string, string]>;
  sitesPicture: string;
  sitesAsk: string;
  sitesGreeting: string;
  also: string;
  apps: string;
  appsNote: string;
  videos: string;
  videosNote: string;
  offer: string;
  by: string;
  terms: string;
  privacy: string;
  greeting: string;
};

export const COPY: Record<Lang, Copy> = {
  az: {
    title: "Restoranınızın üslubunda QR menyu",
    lead: "Məkanınız üçün menyu saytı və eyni dizaynda masaüstü stendlər hazırlayıram. Hər şeyi hazır təhvil verirəm.",
    write: "WhatsApp-a yazın",
    demo: "Nümunəyə baxın",
    pointCamera: "Telefonun kamerasını koda yönəldin: nümunə menyu açılacaq",
    tapCode: "Koda toxunun: nümunə menyu açılacaq",
    opening: "Menyu açılır",
    below: "Aşağıda: saytlar, tətbiqlər, videolar",
    opens: "Qonaq kodu skan etdi. Menyu açıldı.",
    opensNote: "Heç nə yükləmək lazım deyil: bu, adi saytdır.",
    looks: "Məkanınıza uyğun dizayn",
    looksNote: "Rənglər, şriftlər və masaüstü stendlər eyni üslubda.",
    green: "Yaşıl",
    red: "Qırmızı",
    light: "Açıq",
    photos: "Yeməklər şəkilli, məbləğ göz önündə",
    photosNote: "Qonaq baxır, seçir və nə qədər ödəyəcəyini əvvəlcədən bilir.",
    price: "Qiymət dəyişdi? Bir toxunuş bəsdir.",
    priceNote:
      "Kağız menyuda köhnə qiymətin üstündən xətt çəkib yenidən çap etmək lazım gələrdi. Burada isə qonaq yeni qiyməti dərhal görür.",
    tryIt: "Yoxlayın: qiyməti və ya dili dəyişin",
    less: "Qiyməti azalt",
    more: "Qiyməti artır",
    ordering: "İstəsəniz, masadan sifarişi də əlavə edərəm: mətbəx onu dərhal görəcək.",
    sheet: {
      title: "Menyu",
      groups: [
        { name: "İsti yeməklər", rows: [["Göbələkli pasta", "19"], ["Tərəvəzli steyk", "34"], ["Qril toyuq", "20"]] },
        { name: "İçkilər", rows: [["Ev limonadı", "5"], ["Kapuçino", "5"], ["Kəklikotulu çay", "7"]] },
      ],
    },
    dish: ["Vagyu burger", "Mal əti, çedder, soğan"],
    how: "Necə işləyirik",
    steps: [
      ["Mənə yazırsınız", "Məkanın adını, ünvanını və menyunu göndərirsiniz. Menyunun şəkli də olar."],
      ["Maketə baxırsınız", "Telefonunuzda açıb nəyi dəyişmək lazım olduğunu deyirsiniz."],
      ["İşə salırıq", "Sayt işləyir, stendlər masalardadır. Qiymətləri özünüz dəyişirsiniz."],
    ],
    sites: "İstənilən miqyaslı saytlar",
    sitesNote: "Təkcə menyu deyil: hər bir biznes üçün sayt hazırlayıram. Dizayn sıfırdan, sizə uyğun.",
    levels: [
      ["Bir səhifə", "Vizit saytı, kampaniya və ya menyu. Bu sayt da bir səhifədir."],
      ["Şirkət saytı", "Xidmətlər, qiymətlər, əlaqə və onlayn yazılma."],
      ["Onlayn mağaza", "Kataloq, səbət və sifarişlər. Yüzlərlə məhsul da olar."],
    ],
    sitesPicture: "Bu saytın ətrafında bərbərxana, klinika, idman zalı, otel, evlər, tortlar, avtomobil icarəsi və gül mağazası saytları",
    sitesAsk: "Sizə hansı sayt lazımdır?",
    sitesGreeting: "Salam! Biznesim üçün sayt istəyirəm.",
    also: "Tətbiq və videolar da hazırlayıram",
    apps: "Mobil tətbiqlər",
    appsNote: "İdeyadan App Store və Google Play\u2011ə qədər.",
    videos: "Reklam üçün AI videolar",
    videosNote: "Bu video da süni intellektlə hazırlanıb.",
    offer: "Restoranınız üçün maket hazırlayım",
    by: "Alimran, Bakı",
    terms: "İstifadə şərtləri",
    privacy: "Məxfilik",
    greeting: "Salam! Məkanım üçün QR menyu istəyirəm.",
  },
  ru: {
    title: "QR-меню в стиле вашего ресторана",
    lead: "Делаю сайт-меню под ваше заведение и подставки на столы в том же дизайне. Под ключ.",
    write: "Написать в WhatsApp",
    demo: "Открыть пример",
    pointCamera: "Наведите камеру телефона: откроется пример меню",
    tapCode: "Нажмите на код: откроется пример меню",
    opening: "Открываю меню",
    below: "Ниже: сайты, приложения, ролики",
    opens: "Гость навёл камеру. Меню открылось.",
    opensNote: "Ничего скачивать не нужно: это обычный сайт.",
    looks: "Дизайн под ваше заведение",
    looksNote: "Цвета, шрифты и подставки на столах в одном стиле.",
    green: "Зелёный",
    red: "Красный",
    light: "Светлый",
    photos: "Блюда с фото, сумма сразу видна",
    photosNote: "Гость листает, выбирает и знает, сколько выйдет.",
    price: "Цена изменилась? Одно нажатие.",
    priceNote:
      "На бумаге пришлось бы зачёркивать и печатать заново. Здесь гость сразу видит новую цену.",
    tryIt: "Попробуйте: поменяйте цену или язык",
    less: "Уменьшить цену",
    more: "Увеличить цену",
    ordering: "Можно включить и заказ со стола: кухня увидит его сразу.",
    sheet: {
      title: "Меню",
      groups: [
        { name: "Горячее", rows: [["Паста с грибами", "19"], ["Стейк с овощами", "34"], ["Курица на гриле", "20"]] },
        { name: "Напитки", rows: [["Домашний лимонад", "5"], ["Капучино", "5"], ["Чай с чабрецом", "7"]] },
      ],
    },
    dish: ["Бургер Вагю", "Котлета из говядины, чеддер, лук"],
    how: "Как это будет",
    steps: [
      ["Пишете мне", "Название, адрес и меню в любом виде, хоть фотографией."],
      ["Смотрите макет", "Открываете на своём телефоне и говорите, что поправить."],
      ["Запускаем", "Сайт открыт, подставки на столах. Цены меняете сами."],
    ],
    sites: "Сайты любого масштаба",
    sitesNote: "Не только меню: делаю сайты для любого бизнеса. Дизайн с нуля, под вас.",
    levels: [
      ["Одна страница", "Визитка, акция или меню. Этот сайт тоже одна страница."],
      ["Сайт компании", "Услуги, цены, контакты и онлайн-запись."],
      ["Интернет-магазин", "Каталог, корзина и заказы. Хоть сотни товаров."],
    ],
    sitesPicture: "Вокруг этого сайта сайты барбершопа, клиники, спортзала, отеля, домов, тортов, проката машин и магазина цветов",
    sitesAsk: "Какой сайт вам нужен?",
    sitesGreeting: "Здравствуйте! Хочу сайт для своего бизнеса.",
    also: "Ещё делаю приложения и ролики",
    apps: "Приложения",
    appsNote: "От идеи до App Store и Google Play.",
    videos: "ИИ-ролики для рекламы",
    videosNote: "Этот тоже сделан с помощью ИИ.",
    offer: "Покажу макет для вашего ресторана",
    by: "Алимран, Баку",
    terms: "Условия",
    privacy: "Конфиденциальность",
    greeting: "Здравствуйте! Хочу QR-меню для своего заведения.",
  },
  en: {
    title: "A QR menu in your restaurant's style",
    lead: "I build a menu site for your venue and table stands in the same design. Start to finish.",
    write: "Message on WhatsApp",
    demo: "Open the example",
    pointCamera: "Point your phone camera: a sample menu will open",
    tapCode: "Tap the code: a sample menu will open",
    opening: "Opening the menu",
    below: "Below: websites, apps, videos",
    opens: "Point the camera. The menu opens.",
    opensNote: "Nothing to download: it is a regular website.",
    looks: "Designed for your venue",
    looksNote: "Colours, fonts and table stands, all in one style.",
    green: "Green",
    red: "Red",
    light: "Light",
    photos: "Dishes with photos, total in plain sight",
    photosNote: "Guests browse, choose and know what it adds up to.",
    price: "Price changed? One tap.",
    priceNote:
      "On paper you would cross it out and print again. Here the guest sees the new price at once.",
    tryIt: "Try it: change the price or the language",
    less: "Lower the price",
    more: "Raise the price",
    ordering: "Table ordering can be switched on too: the kitchen sees it at once.",
    sheet: {
      title: "Menu",
      groups: [
        { name: "Mains", rows: [["Mushroom pasta", "19"], ["Steak with vegetables", "34"], ["Grilled chicken", "20"]] },
        { name: "Drinks", rows: [["Homemade lemonade", "5"], ["Cappuccino", "5"], ["Thyme tea", "7"]] },
      ],
    },
    dish: ["Wagyu Burger", "Beef patty, aged cheddar, onion"],
    how: "How it goes",
    steps: [
      ["You write to me", "Name, address and the menu in any form, even a photo."],
      ["You see a mockup", "Open it on your own phone and tell me what to change."],
      ["We launch", "The site is live, the stands are on the tables. You change prices yourself."],
    ],
    sites: "Websites of any scale",
    sitesNote: "Not only menus: I build sites for any business. Designed from scratch, around you.",
    levels: [
      ["One page", "A business card, a promotion or a menu. This site is one page too."],
      ["Company site", "Services, prices, contacts and online booking."],
      ["Online shop", "Catalogue, basket and orders. Even hundreds of products."],
    ],
    sitesPicture: "Around this site: sites of a barbershop, a clinic, a gym, a hotel, homes, cakes, car rental and a flower shop",
    sitesAsk: "What site do you need?",
    sitesGreeting: "Hello! I would like a site for my business.",
    also: "I also make apps and videos",
    apps: "Apps",
    appsNote: "From an idea to the App Store and Google Play.",
    videos: "AI videos for ads",
    videosNote: "This one was made with AI too.",
    offer: "I'll show you a mockup for your restaurant",
    by: "Alimran, Baku",
    terms: "Terms",
    privacy: "Privacy",
    greeting: "Hello! I would like a QR menu for my venue.",
  },
};
