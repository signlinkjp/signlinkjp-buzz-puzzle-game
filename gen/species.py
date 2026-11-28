"""Species catalogue for バズるパズル / Nekomino: Cat Puzzle.

130 entries = 105 house cats (16 Japanese favourites + 89 breeds) and
25 big / wild cats.  The catalogue UI is built for all 130 from day one;
the stage list at launch covers 26 kittens and 6 big-cat fusion boards.

Each row: (id, ja, en, family, look, trait, region, rarity)
  family  house | big
  look    art preset (palette / pattern / ear / tail / eyes)
  trait   description category (stripes / spots / patches / solid / point /
          fluffy / curly / hairless / mane / wild)
  region  habitat key
  rarity  1..5
"""

# ------------------------------------------------------------------ looks
# palette = [body, light (belly / chest), dark (pattern / outline), accent (ears / nose)]
LOOKS = {
    "calico":      dict(pal=["#FBE7CE", "#FFFDF8", "#3E2B33", "#FF9D5C"], pattern="calico", ear="upright", tail="long", eye="round", mouth="open", tint="#FFB37A"),
    "tabby":       dict(pal=["#FFB264", "#FFE2BC", "#B9661F", "#FFC6A8"], pattern="tabby", ear="upright", tail="long", eye="happy", mouth="open", tint="#FF9A45"),
    "black":       dict(pal=["#4A4358", "#6C6484", "#221D2E", "#FFB3C7"], pattern="solid", ear="upright", tail="long", eye="star", mouth="smile", tint="#5B5370"),
    "white":       dict(pal=["#FFFFFF", "#FFF8EC", "#CFC3B8", "#FFB3C7"], pattern="solid", ear="upright", tail="long", eye="happy", mouth="smile", tint="#F3E6D6"),
    "tuxedo":      dict(pal=["#3C3648", "#FFFDF7", "#231E30", "#FFB3C7"], pattern="tuxedo", ear="upright", tail="long", eye="happy", mouth="open", tint="#4C4560"),
    "silver":      dict(pal=["#CBD8EC", "#EEF4FF", "#7C8CA8", "#FFB3C7"], pattern="tabby", ear="upright", tail="long", eye="sleepy", mouth="smile", tint="#B7C7DE"),
    "brown":       dict(pal=["#C99B68", "#EED3AC", "#6E4526", "#FFD0AE"], pattern="tabby", ear="upright", tail="long", eye="happy", mouth="smile", tint="#B07A45"),
    "gingerwhite": dict(pal=["#FFB067", "#FFF6E8", "#C86E24", "#FFC6A8"], pattern="bicolor", ear="upright", tail="long", eye="happy", mouth="open", tint="#FF9A45"),
    "blue":        dict(pal=["#A2B3CC", "#D2DEED", "#5F7291", "#FFC0CB"], pattern="solid", ear="upright", tail="long", eye="round", mouth="smile", tint="#8FA3BF"),
    "tortie":      dict(pal=["#6B4A3A", "#D89A63", "#2A1C14", "#F5C79A"], pattern="tortie", ear="upright", tail="long", eye="sleepy", mouth="smile", tint="#8A5B3C"),
    "point":       dict(pal=["#F4E5D2", "#FFFBF3", "#584436", "#FFC0AF"], pattern="point", ear="upright", tail="long", eye="star", mouth="smile", tint="#E8D3BA"),
    "cream":       dict(pal=["#F7E3C2", "#FFFAEE", "#C6A276", "#FFC9A8"], pattern="solid", ear="upright", tail="long", eye="happy", mouth="smile", tint="#EFD3A9"),
    "bicolor":     dict(pal=["#E9D9C8", "#FFFDF8", "#8B7663", "#FFB3C7"], pattern="bicolor", ear="upright", tail="long", eye="happy", mouth="smile", tint="#D8C2A9"),
    "silverclassic": dict(pal=["#C9D3E0", "#F1F5FB", "#66758C", "#FFC9D6"], pattern="classic", ear="upright", tail="long", eye="round", mouth="smile", tint="#AEBDD2"),
    "ticked":      dict(pal=["#D19A55", "#F0D2AC", "#7B4A20", "#FFD2A8"], pattern="ticked", ear="upright", tail="long", eye="star", mouth="smile", tint="#BE8640"),
    "bob":         dict(pal=["#C58B5C", "#E8C7A0", "#6A4426", "#FFD0AE"], pattern="tabby", ear="upright", tail="bob", eye="round", mouth="smile", tint="#AE7443"),
    "curl":        dict(pal=["#E8CDBB", "#FFF4E8", "#9C7A64", "#FFC0CB"], pattern="solid", ear="curl", tail="long", eye="round", mouth="smile", tint="#D6B8A3"),
    "spotted":     dict(pal=["#D9B27E", "#F4DFC0", "#6B4C2E", "#FFE0B0"], pattern="spotted", ear="upright", tail="long", eye="round", mouth="smile", tint="#C79E68"),
    "bengal":      dict(pal=["#D9A25E", "#F2D5AE", "#3B2A1A", "#FFE0B0"], pattern="rosette", ear="upright", tail="long", eye="round", mouth="open", tint="#C98D45"),
    "persian":     dict(pal=["#FFF9F1", "#FFFFFF", "#D3C3B5", "#FFC9D6"], pattern="solid", ear="round", tail="bushy", eye="sleepy", mouth="smile", tint="#F2E3D4"),
    "mainecoon":   dict(pal=["#A97C50", "#Dcbc93", "#57391F", "#FFD9B0"], pattern="tabby", ear="tuft", tail="bushy", eye="happy", mouth="smile", tint="#94673B"),
    "norwegian":   dict(pal=["#B08A63", "#E4CAA8", "#63452A", "#FFD9B0"], pattern="classic", ear="tuft", tail="bushy", eye="round", mouth="smile", tint="#9B744B"),
    "ragdoll":     dict(pal=["#F5E8DC", "#FFFFFF", "#8A7468", "#FFC9D6"], pattern="point", ear="upright", tail="bushy", eye="round", mouth="smile", tint="#E6D2C2"),
    "russian":     dict(pal=["#7F96AF", "#BECFE0", "#455A72", "#FFC0CB"], pattern="solid", ear="upright", tail="long", eye="round", mouth="smile", tint="#6C8299"),
    "angora":      dict(pal=["#FFFFFF", "#FFFBF2", "#D2C6B8", "#FFC9D6"], pattern="solid", ear="upright", tail="bushy", eye="wink", mouth="smile", tint="#F1E7DA"),
    "egyptian":    dict(pal=["#CFC7BB", "#F2ECE1", "#6B5B45", "#FFE0B0"], pattern="spotted", ear="upright", tail="long", eye="star", mouth="open", tint="#BDB3A4"),
    "ocicat":      dict(pal=["#D9B47C", "#F7E2BE", "#6F4E2C", "#FFE0B0"], pattern="spotted", ear="upright", tail="long", eye="round", mouth="smile", tint="#C69C60"),
    "savannah":    dict(pal=["#C9A05E", "#EFD7AC", "#4A3820", "#FFE0B0"], pattern="spotted", ear="tuft", tail="long", eye="star", mouth="smile", tint="#B78C48"),
    "sphynx":      dict(pal=["#E9C6B4", "#FBE4D6", "#B08673", "#FFB3C7"], pattern="solid", ear="upright", tail="thin", eye="round", mouth="smile", tint="#D9AE9A"),
    "wolf":        dict(pal=["#8C8577", "#C4BDAE", "#3D382F", "#FFD0AE"], pattern="wolf", ear="upright", tail="bushy", eye="star", mouth="smile", tint="#79725F"),
    "van":         dict(pal=["#FFFFFF", "#FFF8EE", "#C7793A", "#FFB3C7"], pattern="bicolor", ear="upright", tail="bushy", eye="round", mouth="smile", tint="#F2E6D6"),
    "munchkin":    dict(pal=["#F2A45A", "#FFE0BA", "#A85C1C", "#FFC6A8"], pattern="tabby", ear="upright", tail="long", eye="star", mouth="open", tint="#E08E3E"),
    "fold":        dict(pal=["#EFD9B9", "#FFF5E4", "#B0926A", "#FFC6A8"], pattern="solid", ear="fold", tail="long", eye="sleepy", mouth="smile", tint="#DEC29A"),
    # big cats
    "wildcat":     dict(pal=["#B98D5C", "#E2C49A", "#5E4226", "#F6D6AE"], pattern="tabby", ear="tuft", tail="bob", eye="round", mouth="smile", tint="#A27742", big=True),
    "jaguar":      dict(pal=["#E3B467", "#F7DCA8", "#2F2417", "#FFE6B4"], pattern="rosette", ear="round", tail="thick", eye="star", mouth="open", tint="#D19C43", big=True),
    "cheetah":     dict(pal=["#E9C072", "#F9E1B2", "#33271A", "#FFE9BE"], pattern="spotted", ear="round", tail="long", eye="round", mouth="smile", tint="#D8A94F", big=True, tear=True),
    "tiger":       dict(pal=["#F0A63C", "#FFE0B4", "#2A1B12", "#FFD8A8"], pattern="tiger", ear="round", tail="thick", eye="star", mouth="open", tint="#DE8C24", big=True),
    "lion":        dict(pal=["#E8B96F", "#F9DFB2", "#6A431F", "#FFE6BE"], pattern="solid", ear="round", tail="tuft", eye="round", mouth="smile", tint="#D5A24F", big=True, mane=True),
    "snowleopard": dict(pal=["#DDE2E6", "#F7F9FB", "#565F6B", "#F2E3D8"], pattern="rosette", ear="round", tail="bushy", eye="star", mouth="smile", tint="#C9D2D9", big=True),
    "puma":        dict(pal=["#C9A27C", "#E9D0B4", "#7A5638", "#F2D8BC"], pattern="solid", ear="round", tail="thick", eye="round", mouth="smile", tint="#B58B62", big=True),
    "serval":      dict(pal=["#E0B96C", "#F7DEAE", "#2E2318", "#FFE6B8"], pattern="spotted", ear="big", tail="long", eye="star", mouth="smile", tint="#CE9F44", big=True),
    "manul":       dict(pal=["#C4B49A", "#E8DDC8", "#5E5342", "#F2E4C8"], pattern="tabby", ear="round", tail="bushy", eye="sleepy", mouth="smile", tint="#B0A084", big=True),
    "clouded":     dict(pal=["#D6C39C", "#F2E6C8", "#4A3D28", "#FFE8C0"], pattern="classic", ear="round", tail="bushy", eye="round", mouth="smile", tint="#C2AC7C", big=True),
    "ocelot":      dict(pal=["#D8AC68", "#F5DCB0", "#3A2A18", "#FFE6BC"], pattern="rosette", ear="round", tail="long", eye="star", mouth="smile", tint="#C69644", big=True),
    "caracal":     dict(pal=["#C99563", "#EAD0AC", "#6B4527", "#F7DCB8"], pattern="solid", ear="tuft", tail="bob", eye="round", mouth="smile", tint="#B37D45", big=True),
    "golden":      dict(pal=["#D9A85C", "#F5DCA8", "#4F3820", "#FFE4B4"], pattern="ticked", ear="round", tail="thick", eye="star", mouth="smile", tint="#C4923E", big=True),
}

TRAIT_KEYS = ["stripes", "spots", "patches", "solid", "point", "fluffy",
              "curly", "hairless", "mane", "wild"]

REGIONS = ["jp", "asia", "europe", "north_america", "south_america",
           "africa", "middle_east", "oceania", "eurasia", "worldwide"]

# ------------------------------------------------------------------ species
# (id, ja, en, family, look, trait, region, rarity)
HOUSE = [
    ("mike", "ミケ", "Calico", "house", "calico", "patches", "jp", 1),
    ("chatora", "チャトラ", "Ginger Tabby", "house", "tabby", "stripes", "jp", 1),
    ("kuro", "クロ", "Black Cat", "house", "black", "solid", "jp", 1),
    ("shiro", "シロ", "White Cat", "house", "white", "solid", "jp", 1),
    ("hachiware", "ハチワレ", "Tuxedo", "house", "tuxedo", "patches", "jp", 2),
    ("sabatora", "サバトラ", "Silver Tabby", "house", "silver", "stripes", "jp", 2),
    ("kijitora", "キジトラ", "Brown Tabby", "house", "brown", "stripes", "jp", 1),
    ("chashiro", "チャシロ", "Ginger & White", "house", "gingerwhite", "patches", "jp", 2),
    ("gure", "グレー", "Blue Gray", "house", "blue", "solid", "jp", 2),
    ("sabi", "サビ", "Tortoiseshell", "house", "tortie", "patches", "jp", 2),
    ("shamu", "シャム風", "Pointed", "house", "point", "point", "jp", 3),
    ("cream", "クリーム", "Cream", "house", "cream", "solid", "jp", 2),
    ("kuroshiro", "クロシロ", "Black & White", "house", "tuxedo", "patches", "jp", 2),
    ("shiromike", "シロミケ", "White Calico", "house", "calico", "patches", "jp", 3),
    ("kijishiro", "キジシロ", "Brown & White", "house", "bicolor", "patches", "jp", 2),
    ("gurewhite", "グレーシロ", "Gray & White", "house", "bicolor", "patches", "jp", 2),

    ("abyssinian", "アビシニアン", "Abyssinian", "house", "ticked", "stripes", "africa", 3),
    ("american_bobtail", "アメリカンボブテイル", "American Bobtail", "house", "bob", "stripes", "north_america", 4),
    ("american_curl", "アメリカンカール", "American Curl", "house", "curl", "solid", "north_america", 4),
    ("american_shorthair", "アメリカンショートヘア", "American Shorthair", "house", "silverclassic", "stripes", "north_america", 3),
    ("american_wirehair", "アメリカンワイヤーヘア", "American Wirehair", "house", "curl", "curly", "north_america", 4),
    ("arabian_mau", "アラビアンマウ", "Arabian Mau", "house", "spotted", "stripes", "middle_east", 4),
    ("asian", "アジアン", "Asian", "house", "ticked", "solid", "asia", 4),
    ("australian_mist", "オーストラリアンミスト", "Australian Mist", "house", "spotted", "spots", "oceania", 4),
    ("balinese", "バリニーズ", "Balinese", "house", "point", "point", "asia", 3),
    ("bengal", "ベンガル", "Bengal", "house", "bengal", "spots", "asia", 4),
    ("birman", "バーマン", "Birman", "house", "point", "point", "asia", 4),
    ("bombay", "ボンベイ", "Bombay", "house", "black", "solid", "north_america", 3),
    ("brazilian_shorthair", "ブラジリアンショートヘア", "Brazilian Shorthair", "house", "tabby", "stripes", "south_america", 4),
    ("british_longhair", "ブリティッシュロングヘア", "British Longhair", "house", "blue", "fluffy", "europe", 4),
    ("british_shorthair", "ブリティッシュショートヘア", "British Shorthair", "house", "blue", "solid", "europe", 3),
    ("burmese", "バーミーズ", "Burmese", "house", "brown", "solid", "asia", 3),
    ("burmilla", "バーミラ", "Burmilla", "house", "silver", "solid", "europe", 4),
    ("california_spangled", "カリフォルニアスパングル", "California Spangled", "house", "spotted", "spots", "north_america", 5),
    ("chartreux", "シャルトリュー", "Chartreux", "house", "blue", "solid", "europe", 4),
    ("chausie", "シャウジー", "Chausie", "house", "ticked", "stripes", "africa", 5),
    ("colorpoint_shorthair", "カラーポイントショートヘア", "Colorpoint Shorthair", "house", "point", "point", "north_america", 4),
    ("cornish_rex", "コーニッシュレックス", "Cornish Rex", "house", "curl", "curly", "europe", 4),
    ("cymric", "キムリック", "Cymric", "house", "bob", "fluffy", "europe", 5),
    ("devon_rex", "デボンレックス", "Devon Rex", "house", "curl", "curly", "europe", 4),
    ("donskoy", "ドンスコイ", "Donskoy", "house", "sphynx", "hairless", "europe", 5),
    ("dragon_li", "ドラゴンリー", "Dragon Li", "house", "brown", "stripes", "asia", 5),
    ("egyptian_mau", "エジプシャンマウ", "Egyptian Mau", "house", "egyptian", "spots", "africa", 4),
    ("european_shorthair", "ヨーロピアンショートヘア", "European Shorthair", "house", "tabby", "stripes", "europe", 3),
    ("exotic_shorthair", "エキゾチックショートヘア", "Exotic Shorthair", "house", "persian", "fluffy", "north_america", 3),
    ("german_rex", "ジャーマンレックス", "German Rex", "house", "curl", "curly", "europe", 5),
    ("havana_brown", "ハバナブラウン", "Havana Brown", "house", "brown", "solid", "north_america", 4),
    ("highland_fold", "ハイランドフォールド", "Highland Fold", "house", "fold", "fluffy", "europe", 5),
    ("himalayan", "ヒマラヤン", "Himalayan", "house", "point", "point", "asia", 3),
    ("japanese_bobtail", "ジャパニーズボブテイル", "Japanese Bobtail", "house", "bob", "solid", "asia", 3),
    ("javanese", "ジャバニーズ", "Javanese", "house", "point", "point", "north_america", 4),
    ("khao_manee", "カオマニー", "Khao Manee", "house", "white", "solid", "asia", 5),
    ("korat", "コラット", "Korat", "house", "blue", "solid", "asia", 4),
    ("kurilian_bobtail", "クリリアンボブテイル", "Kurilian Bobtail", "house", "bob", "fluffy", "europe", 5),
    ("laperm", "ラパーマ", "LaPerm", "house", "curl", "curly", "north_america", 4),
    ("lykoi", "ライコイ", "Lykoi", "house", "wolf", "hairless", "north_america", 5),
    ("maine_coon", "メインクーン", "Maine Coon", "house", "mainecoon", "fluffy", "north_america", 3),
    ("manx", "マンクス", "Manx", "house", "bob", "solid", "europe", 4),
    ("minskin", "ミンスキン", "Minskin", "house", "sphynx", "hairless", "north_america", 5),
    ("munchkin", "マンチカン", "Munchkin", "house", "munchkin", "stripes", "north_america", 3),
    ("nebelung", "ネベラング", "Nebelung", "house", "blue", "fluffy", "north_america", 4),
    ("neva_masquerade", "ネヴァマスカレード", "Neva Masquerade", "house", "point", "point", "europe", 4),
    ("norwegian_forest", "ノルウェージャンフォレストキャット", "Norwegian Forest", "house", "norwegian", "fluffy", "europe", 3),
    ("ocicat", "オシキャット", "Ocicat", "house", "ocicat", "spots", "north_america", 4),
    ("oriental_shorthair", "オリエンタルショートヘア", "Oriental Shorthair", "house", "point", "solid", "asia", 4),
    ("persian", "ペルシャ", "Persian", "house", "persian", "fluffy", "middle_east", 3),
    ("peterbald", "ピーターボールド", "Peterbald", "house", "sphynx", "hairless", "europe", 5),
    ("pixie_bob", "ピクシーボブ", "Pixie-bob", "house", "bob", "stripes", "north_america", 5),
    ("ragamuffin", "ラガマフィン", "Ragamuffin", "house", "mainecoon", "fluffy", "north_america", 4),
    ("ragdoll", "ラグドール", "Ragdoll", "house", "ragdoll", "point", "north_america", 3),
    ("russian_blue", "ロシアンブルー", "Russian Blue", "house", "russian", "solid", "europe", 3),
    ("savannah", "サバンナ", "Savannah", "house", "savannah", "spots", "africa", 5),
    ("scottish_fold", "スコティッシュフォールド", "Scottish Fold", "house", "fold", "solid", "europe", 3),
    ("scottish_straight", "スコティッシュストレート", "Scottish Straight", "house", "blue", "solid", "europe", 3),
    ("selkirk_rex", "セルカークレックス", "Selkirk Rex", "house", "curl", "curly", "north_america", 4),
    ("serengeti", "セレンゲティ", "Serengeti", "house", "spotted", "spots", "africa", 5),
    ("siamese", "シャム", "Siamese", "house", "point", "point", "asia", 3),
    ("siberian", "サイベリアン", "Siberian", "house", "mainecoon", "fluffy", "europe", 4),
    ("singapura", "シンガプーラ", "Singapura", "house", "ticked", "stripes", "asia", 4),
    ("snowshoe", "スノーシュー", "Snowshoe", "house", "point", "point", "north_america", 4),
    ("sokoke", "ソコケ", "Sokoke", "house", "tabby", "stripes", "africa", 5),
    ("somali", "ソマリ", "Somali", "house", "ticked", "fluffy", "africa", 4),
    ("sphynx", "スフィンクス", "Sphynx", "house", "sphynx", "hairless", "north_america", 4),
    ("thai", "タイ", "Thai", "house", "point", "point", "asia", 4),
    ("tonkinese", "トンキニーズ", "Tonkinese", "house", "point", "point", "asia", 4),
    ("toyger", "トイガー", "Toyger", "house", "tiger", "stripes", "north_america", 5),
    ("turkish_angora", "ターキッシュアンゴラ", "Turkish Angora", "house", "angora", "fluffy", "middle_east", 4),
    ("turkish_van", "ターキッシュバン", "Turkish Van", "house", "van", "patches", "middle_east", 4),
    ("ukrainian_levkoy", "ウクライニアンレフコイ", "Ukrainian Levkoy", "house", "sphynx", "hairless", "europe", 5),
    ("york_chocolate", "ヨークチョコレート", "York Chocolate", "house", "brown", "fluffy", "north_america", 5),
    ("minuet", "ミヌエット", "Minuet", "house", "persian", "fluffy", "north_america", 5),
    ("kinkalow", "キンカロー", "Kinkalow", "house", "fold", "solid", "north_america", 5),
    ("lambkin", "ラムキン", "Lambkin", "house", "curl", "curly", "north_america", 5),
    ("skookum", "スクークム", "Skookum", "house", "bob", "curly", "north_america", 5),
    ("chantilly_tiffany", "シャンティリーティファニー", "Chantilly-Tiffany", "house", "black", "fluffy", "north_america", 5),
    ("foldex", "フォルデックス", "Foldex", "house", "fold", "solid", "europe", 5),
    ("ojos_azules", "オホスアスレス", "Ojos Azules", "house", "blue", "solid", "north_america", 5),
    ("raas", "ラース", "Raas", "house", "blue", "solid", "oceania", 5),
    ("sam_sawet", "サムサウェット", "Sam Sawet", "house", "black", "solid", "asia", 5),
    ("suphalak", "スパラック", "Suphalak", "house", "brown", "solid", "asia", 5),
    ("karelian_bobtail", "カレリアンボブテイル", "Karelian Bobtail", "house", "bob", "fluffy", "europe", 5),
    ("mekong_bobtail", "メコンロングテール", "Mekong Bobtail", "house", "bob", "point", "asia", 5),
    ("bambino", "バンビーノ", "Bambino", "house", "sphynx", "hairless", "north_america", 5),
    ("dwelf", "ドウェルフ", "Dwelf", "house", "sphynx", "hairless", "north_america", 5),
    ("highlander", "ハイランダー", "Highlander", "house", "bob", "stripes", "north_america", 5),
]

BIG = [
    ("yamanyan", "ヤマネコ", "Wildcat", "big", "wildcat", "wild", "eurasia", 4),
    ("jaguar", "ジャガー", "Jaguar", "big", "jaguar", "spots", "south_america", 5),
    ("cheetah", "チーター", "Cheetah", "big", "cheetah", "spots", "africa", 5),
    ("tiger", "トラ", "Tiger", "big", "tiger", "stripes", "asia", 5),
    ("lion", "ライオン", "Lion", "big", "lion", "mane", "africa", 5),
    ("snow_leopard", "ユキヒョウ", "Snow Leopard", "big", "snowleopard", "spots", "asia", 5),
    ("leopard", "ヒョウ", "Leopard", "big", "jaguar", "spots", "africa", 5),
    ("puma", "ピューマ", "Puma", "big", "puma", "solid", "north_america", 4),
    ("ocelot", "オセロット", "Ocelot", "big", "ocelot", "spots", "south_america", 5),
    ("serval", "サーバル", "Serval", "big", "serval", "spots", "africa", 5),
    ("caracal", "カラカル", "Caracal", "big", "caracal", "solid", "africa", 5),
    ("african_wildcat", "リビアヤマネコ", "African Wildcat", "big", "wildcat", "wild", "africa", 4),
    ("manul", "マヌルネコ", "Pallas's Cat", "big", "manul", "wild", "asia", 5),
    ("fishing_cat", "スナドリネコ", "Fishing Cat", "big", "ocelot", "spots", "asia", 5),
    ("european_wildcat", "ヨーロッパヤマネコ", "European Wildcat", "big", "wildcat", "wild", "europe", 4),
    ("iberian_lynx", "イベリアオオヤマネコ", "Iberian Lynx", "big", "caracal", "spots", "europe", 5),
    ("amur_leopard", "アムールヒョウ", "Amur Leopard", "big", "snowleopard", "spots", "eurasia", 5),
    ("clouded_leopard", "ウンピョウ", "Clouded Leopard", "big", "clouded", "spots", "asia", 5),
    ("bornean_bay_cat", "ボルネオヤマネコ", "Bornean Bay Cat", "big", "golden", "wild", "asia", 5),
    ("jaguarundi", "ジャガランディ", "Jaguarundi", "big", "puma", "solid", "south_america", 5),
    ("gray_cat", "ハイイロネコ", "Pampas Cat", "big", "manul", "stripes", "south_america", 5),
    ("asian_golden_cat", "アジアゴールデンキャット", "Asian Golden Cat", "big", "golden", "solid", "asia", 5),
    ("margay", "マーゲイ", "Margay", "big", "ocelot", "spots", "south_america", 5),
    ("oncilla", "ジャガーネコ", "Oncilla", "big", "ocelot", "spots", "south_america", 5),
    ("canada_lynx", "カナダオオヤマネコ", "Canada Lynx", "big", "caracal", "wild", "north_america", 5),
]

SPECIES = HOUSE + BIG

# ------------------------------------------------------------- stage plan
# playable kittens, in stage order: (species id, pose, difficulty pieces)
KITTENS = [
    ("mike", "sit_a", 3),
    ("chatora", "sit_b", 3),
    ("kuro", "tall", 3),
    ("shiro", "round", 3),
    ("hachiware", "sit_c", 3),
    ("sabatora", "loaf", 3),
    ("kijitora", "stand", 3),
    ("chashiro", "paws", 3),
    ("gure", "round", 4),
    ("sabi", "sit_d", 4),
    ("shamu", "slim", 3),
    ("cream", "chubby", 4),
    ("kuroshiro", "mini", 3),
    ("shiromike", "sit_c", 4),
    ("kijishiro", "tailstep", 4),
    ("gurewhite", "wide", 4),
    ("bengal", "stand", 4),
    ("scottish_fold", "loaf", 4),
    ("munchkin", "mini", 4),
    ("maine_coon", "big", 5),
    ("ragdoll", "tall", 5),
    ("russian_blue", "slim", 4),
    ("persian", "chubby", 5),
    ("siamese", "slim", 5),
    ("bombay", "tall", 5),
    ("turkish_angora", "wide", 5),
]

# fusion stages: (id, species id, pieces, mask name)
FUSIONS = [
    ("f01", "yamanyan", ["mike", "chatora", "kuro"], "wildcat"),
    ("f02", "jaguar", ["hachiware", "sabatora", "bengal", "kijitora"], "jaguar"),
    ("f03", "cheetah", ["chashiro", "gure", "cream", "munchkin"], "cheetah"),
    ("f04", "tiger", ["chatora", "kijitora", "chashiro", "bengal"], "tiger"),
    ("f05", "lion", ["mike", "shiro", "hachiware", "kijishiro", "gurewhite"], "lion"),
    ("f06", "snow_leopard", ["shiro", "sabatora", "russian_blue", "persian"], "snow_leopard"),
]


def species_map():
    out = {}
    for row in SPECIES:
        sid, ja, en, family, look, trait, region, rarity = row
        out[sid] = dict(id=sid, ja=ja, en=en, family=family, look=look,
                        trait=trait, region=region, rarity=rarity)
    return out


if __name__ == "__main__":
    print("house", len(HOUSE), "big", len(BIG), "total", len(SPECIES))
    ids = [r[0] for r in SPECIES]
    assert len(ids) == len(set(ids)), "duplicate id"
    assert len(HOUSE) == 105 and len(BIG) == 25, (len(HOUSE), len(BIG))
    sm = species_map()
    for sid in {k for k, _, _ in KITTENS} | {f[1] for f in FUSIONS}:
        assert sid in sm, sid
    print("playable kittens", len(KITTENS), "fusions", len(FUSIONS))
    print("looks used", sorted({r[4] for r in SPECIES}))
