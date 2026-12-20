/* Sürüm notları (Ayarlar > Sürümler). Eskiden yeniye; ekranda en yeni üstte görünür.
   Her sürüm: v (ad), d (ilk commit, Türkiye saati), title, items ([tür, metin]; tür: yeni | iyi | fix | geri), commits ([kısa hash, 'YYYY-MM-DD HH:MM', başlık]).
   Yeni sürüm eklerken: son girişin altına v0.N ekle ve test/changelog.test.mjs'i çalıştır. */
window.CHANGELOG = [
  { v: 'v0', d: '2026-10-03 19:56', title: 'İlk sürüm', items: [
      ['yeni', 'Yediklerini yazarak ekle; yapay zekâ kalori, protein, karbonhidrat ve yağı hesaplar.'],
      ['yeni', 'Hesap ve giriş, yönetici paneli (davet koduyla kayıt), USDA ve Open Food Facts ile değer doğrulama.'],
      ['yeni', 'Telefona kurulabilen uygulama (PWA); arayüz çevrimdışı da açılır.']],
    commits: [['ea9248a', '2026-10-03 19:56', 'İlk commit (Initial commit)']] },
  { v: 'v0.1', d: '2026-10-03 20:29', title: 'Barkod ve yemek fotoğrafı', items: [
      ['yeni', 'Kamerayla barkod okuma (her cihazda); yanlış okumayı kontrol hanesiyle engeller, fotoğraftan da barkod okur.'],
      ['yeni', 'Yemek fotoğrafından porsiyon tahmini (gram aralığı ve güven puanıyla); uygulama içi kamera.']],
    commits: [['fb732ec', '2026-10-03 20:29', 'Kamerayla barkod okuma (her cihazda) ve yemek fotoğrafından tahmin']] },
  { v: 'v0.2', d: '2026-10-04 00:03', title: 'Yedek yapay zekâ ve sistem durumu', items: [
      ['yeni', 'NVIDIA (DeepSeek) yedek yapay zekâ sağlayıcısı.'],
      ['yeni', 'Üst çubukta durum noktası: veritabanı, yapay zekâ ve besin kaynaklarının çalışıp çalışmadığı ve yanıt süresi (ms).']],
    commits: [['78c18e4', '2026-10-04 00:03', 'NVIDIA (DeepSeek) yedek yapay zekâ sağlayıcısı'], ['1e050ff', '2026-10-04 00:10', 'Sistem durumu paneli: üst çubukta nokta, tıklayınca servisler ve ms']] },
  { v: 'v0.3', d: '2026-10-04 17:22', title: 'Yapay zekâ çökse de hesaplama', items: [
      ['yeni', 'Yapay zekâsız yedek hesaplayıcı: yerel USDA tablosu (7.793 besin) Türkçe yazıyı ayrıştırır; bulamadığını uydurmaz.'],
      ['yeni', 'Devre kesici: bozuk model geçici dışlanır, yavaş model sıradakini geciktirmez; Groq, Cerebras ve Mistral eklendi.']],
    commits: [['cb169d0', '2026-10-04 17:22', 'Yapay zekâsız yedek hesaplayıcı: yerel USDA besin tablosu'], ['fd71c00', '2026-10-04 17:26', 'Devre kesici, kısa zaman aşımı ve yeni yapay zekâ sağlayıcıları (Groq, Cerebras, Mistral)']] },
  { v: 'v0.4', d: '2026-10-04 17:28', title: 'Dayanıklılık, yedekleme, model sırası', items: [
      ['yeni', 'Otomatik ve doğrulanmış veritabanı yedeği (her açılışta ve günlük); sunucu izleyici ve yedek senkron betikleri.'],
      ['yeni', 'Detaylı analizde karbonhidrat dağılımı: şeker, lif, nişasta ve net karbonhidrat.'],
      ['iyi', 'Model sırası 16 yemekle ölçülerek yeniden düzenlendi (en doğru ve hızlı modeller başta; en iyisi ≈ %0,5 kalori hatası); kapanan modeller çıkarıldı.'],
      ['fix', 'Tarayıcı eklentisi gibi uygulama dışı hatalar artık kırmızı hata bandında gösterilmiyor.']],
    commits: [['fd65094', '2026-10-04 17:28', 'Otomatik doğrulanmış veritabanı yedeği, döndürme, yönetici düğmesi, durum paneli'], ['4d38de3', '2026-10-04 17:33', 'Dayanıklılık: sunucu tarafı izleyici ve yedek senkronu, güncel model zinciri'], ['58836d4', '2026-10-04 17:36', 'Karbonhidrat dağılımı satırı; eklenti kaynaklı hatalar kırmızı bantta gösterilmez'], ['e89a6fc', '2026-10-04 17:40', 'Groq: qwen3.8 görüntü destekli olarak sınıflandı'], ['c797ea7', '2026-10-04 18:04', 'Model sırası ölçüme göre: en doğru ve hızlı modeller başta']] },
  { v: 'v0.5', d: '2026-10-06 18:18', title: 'Apple Sağlık ve veri koruması', items: [
      ['yeni', 'Apple Sağlık: iPhone Kısayolları yakılan kaloriyi gönderir; Bugün ekranında net kalori (yenen − yakılan) ve "Sağlık\'tan çek" düğmesi.'],
      ['yeni', 'Güncellemede veri kaybına karşı koruma: kalıcı /data yoksa sunucu açılmaz; yönetici panelinden yedek indirme.'],
      ['yeni', '"Sağlık\'a bağla" kısayolu ve 3 adımlık başlangıç rehberi.'],
      ['iyi', 'Sağlık bağlıyken yakılan kalori elle girilemez; veriler çakışmaz.']],
    commits: [['df08637', '2026-10-06 18:18', 'Veri koruması, yönetici yedeği ve Apple Sağlık entegrasyonu'], ['5063bea', '2026-10-06 18:59', 'Bugün ekranına "Sağlık\'a bağla" bağlantısı ve başlangıç rehberi'], ['37961dc', '2026-10-06 19:04', 'Apple Sağlık bağlıyken yakılan kalori elle girilemez']] },
  { v: 'v0.6', d: '2026-10-06 20:12', title: 'Sağlık düğmeleri', items: [
      ['yeni', 'Sağlık bağlanınca "Yakılan kalori ekle" veriyi otomatik çeker; "Sağlık\'a bağla" düğmesi bağlanınca "Sağlık\'tan çek"e dönüşür.'],
      ['iyi', 'Bilgi mesajları artık hata gibi kırmızı görünmüyor.'],
      ['geri', 'Deneme olarak eklenen günlük bir sayaç aynı gün geri alındı.']],
    commits: [['205e97e', '2026-10-06 20:12', 'Bugün ekranına günlük sayaç eklendi'], ['20354af', '2026-10-06 20:18', 'Geri al: günlük sayaç kaldırıldı'], ['6cac772', '2026-10-06 20:32', 'Sağlık bağlanınca "Yakılan kalori ekle" kalır ve otomatik çeker']] },
  { v: 'v0.7', d: '2026-10-11 00:19', title: 'Antrenman günlüğü, program ve güç analizi', items: [
      ['yeni', 'Bugün ekranında antrenman kartı: hareket, set, kilo × tekrar, ~40 hazır hareket, geçen seferin değerleri, yeni rekor rozeti.'],
      ['yeni', 'Ayarlar > Program: haftanın her günü için dinlenme/antrenman; harekete set × tekrar @ kg hedefi. Program gününde hareketler kendiliğinden gelir, yalnızca kilo ve tekrar girilir.'],
      ['yeni', 'Analiz > Güç: tahmini 1RM, rekor, grafik, haftalık ve 4 haftalık karşılaştırma, çalışma kilosu, durağanlık uyarısı, program uyumu, yapay zekâ yorumu.'],
      ['yeni', 'Tek satır giriş (Set × Tekrar @ Kilo) ve tükeniş seti 🔥.'],
      ['iyi', 'Antrenman kartı yemek bölümünün altına taşındı.']],
    commits: [['f78ab39', '2026-10-11 00:19', 'Antrenman günlüğü ve güç takibi'], ['5aaae0d', '2026-10-11 00:32', 'Antrenman programı ve detaylı güç analizi'], ['9ea8bc9', '2026-10-11 00:37', 'Programda set x tekrar @ kg hedefi ve haftalık güç analizi'], ['c909741', '2026-10-11 00:43', 'Kilolara göre güç analizi ve kilo giriş başlıkları'], ['2a22595', '2026-10-11 00:49', 'Tek satır giriş (Set x Tekrar @ Kilo) ve tükeniş seti'], ['b3c8d9c', '2026-10-11 00:51', 'Antrenman kartı yemek bölümünün altına taşındı']] },
  { v: 'v0.8', d: '2026-10-11 01:16', title: 'Uyku analizi', items: [
      ['yeni', 'Apple Sağlık uyku verisi: Bugün ekranında Uyku kartı, evre ve gece hesabı, Geçmiş rozeti, koç yorumuna dahil. Mevcut kalori kısayolu aynen çalışır.']],
    commits: [['cc6837d', '2026-10-11 01:16', 'Apple Sağlık uyku analizi: Bugün ekranında Uyku kartı']] },
  { v: 'v0.9', d: '2026-10-11 20:47', title: 'Yemek ekleme düzeltmesi', items: [
      ['fix', '"Bugün ekle"ye basınca "Hareket adını yaz" çıkıp yemek eklenmiyordu (antrenman programıyla eylem adı çakışması). Düzeltildi; benzer çakışmaları yakalayan test eklendi.'],
      ['fix', 'Eski bozuk dosya telefonda takılı kalmasın diye uygulama dosyaları artık önce ağdan alınıyor.']],
    commits: [['2f41df3', '2026-10-11 20:47', 'Düzeltme: yemek ekleme bozulmuştu (eylem adı çakışması)'], ['04cf6e1', '2026-10-11 21:35', 'Servis çalışanı: arayüz dosyaları önce ağdan alınır']] },
  { v: 'v0.10', d: '2026-10-12 18:16', title: 'Program ekranı düzeltmesi', items: [
      ['fix', 'Programa hareket ekleyince sayfanın en alta atlaması giderildi; sayfa olduğu yerde kalıyor.']],
    commits: [['cda87ad', '2026-10-12 18:16', 'Düzeltme: programa hareket eklenince sayfa en alta atlıyordu']] },
  { v: 'v0.11', d: '2026-10-13 15:20', title: 'İçecek tablosu', items: [
      ['yeni', '"250 ml beyaz monster" gibi yazılar miktara göre hesaplanır: Monster, Red Bull, Burn, kola, Fanta, Sprite, gazoz, limonata, ice tea / FuseTea, ayran, süt, soda, meyve suyu, çay, kahve. Enerji içeceklerinde kafein notu.'],
      ['iyi', 'Tabloda olmayan veya emin olunmayan içecekler yapay zekâya bırakılır; kayıtlı ürünlerin önceliği korunur.']],
    commits: [['a766457', '2026-10-13 15:20', 'İçecek tablosu: markalı içecekler miktara göre hesaplanır'], ['d2a91c6', '2026-10-13 15:23', 'İçecek tablosuna ünlü içecekler eklendi']] },
  { v: 'v0.12', d: '2026-10-13 15:35', title: 'Sürüm notları', items: [
      ['yeni', 'Ayarlar > Sürümler: yapılan her güncellemenin tarihi, saati, yeni özellikleri ve düzeltilen hataları; ilgili commit\'ler.']],
    commits: [['b7aa0e4', '2026-10-13 15:30', 'Sürüm notları: Ayarlar > Sürümler (v0 → v0.12)']] },
  { v: 'v0.13', d: '2026-10-14 00:20', title: 'Sporcu takibi', items: [
      ['yeni', 'Sabah kontrolü ve hazır oluş skoru: enerji, uyku kalitesi, motivasyon, kas ağrısı ve stres (1–5) + Apple Sağlık uykusu birleşir; skora göre "yüklen / hafiflet / dinlen" önerisi. Analiz\'de 14 günlük grafik.'],
      ['yeni', 'RIR (sette kaç tekrar daha yapabilirdin): her harekete girilir; Analiz > Güç\'te ortalama zorluk yorumu ve deload (hafif hafta) önerisi (uzun süre ara vermeme, hep tükeniş, düşük hazır oluş, güç düşüşü).'],
      ['yeni', 'Dinlenme zamanlayıcısı: 60 sn / 90 sn / 2 dk / 3 dk, +30 sn; bitince titreşim ve ses.'],
      ['yeni', 'Vücut ölçüleri (bel, göğüs, kol, kalça, uyluk, boyun, yağ oranı) ve ilk–son değişim; ilerleme fotoğrafları (ön/yan/arka, yan yana karşılaştırma) yalnızca bu cihazda saklanır.'],
      ['yeni', 'Kardiyo kaydı (koşu, yürüyüş, bisiklet, yüzme, kürek, eliptik, HIIT): süre, mesafe, tempo/hız; haftalık toplam grafiği.'],
      ['yeni', 'Protein planı: g/kg hedefi, öğüne göre dağılım ve antrenman öncesi/sonrası öğün türleri; tek öğüne yığılma ve antrenman sonrası eksik protein uyarısı.'],
      ['yeni', 'Kilo hedefi (hedef kilo + isteğe bağlı tarih): kalan kg, gerçek hız, tahmini varış tarihi, güvenli hız aralığı ve önerilen günlük kalori.'],
      ['yeni', 'Sakatlık / ağrı notları: Bugün ekranında uyarı; yapay zekâ koç yorumlarında dikkate alınır.'],
      ['yeni', 'Hatırlatmalar: sabah kontrolü, takviye, tartılma günü, antrenman ve su; yalnızca yapılmamış işler için. Uygulama kapalıyken bildirim gelmez, açınca "Bekleyenler" kartı çıkar.'],
      ['yeni', 'Analiz başında haftalık özet (kalori, protein, antrenman, uyku, hazır oluş, kilo; önceki haftayla fark ve yorum). Ayarlar > Veri\'den Excel/CSV indirme (günlük özet, yemekler, antrenman). Geçmişte 🔋 🏃 📏 rozetleri.']],
    commits: [['3de1f63', '2026-10-14 00:19', 'Sporcu takibi (v0.13): hazır oluş, RIR/deload, dinlenme sayacı, ölçüler, fotoğraf, kardiyo, protein planı, kilo hedefi, sakatlık, hatırlatma, CSV']] },
  { v: 'v0.14', d: '2026-10-14 00:35', title: 'Hedef kiloya göre kalori', items: [
      ['yeni', 'Hedef kilo (ve isteğe bağlı tarih) girince günlük kalori hedefin otomatik buna göre hesaplanır: haftalık hız → günlük açık/fazla. Yön (yağ yak / kas) hedef kilodan belirlenir.'],
      ['iyi', 'Güvenlik sınırları: verirken en çok %1, alırken en çok %0,5 vücut ağırlığı/hafta; günlük açık en çok %25, fazla en çok %20; kalori bazal metabolizmanın altına inmez. Tarih bu hıza yetişmiyorsa uyarı ve gerçekçi varış tarihi gösterilir.'],
      ['iyi', 'Profil kartında günlük kalori, haftalık hız ve tahmini varış tarihi anında görünür; Analiz > Kilo hedefi\'nde "günlük hedefimi … kcal yap" düğmesi (formül ya da gerçek harcamana göre).'],
      ['iyi', 'Kalori hedefini elle değiştirdiysen hedef kilo değişince ona dokunulmaz; "Hedeflerimi hesapla" yeniden hedef kiloya göre hesaplar.']],
    commits: [['51ef8e3', '2026-10-14 00:32', 'Hedef kiloya göre kalori hesabı (v0.14)']] },
  { v: 'v0.15', d: '2026-10-14 00:40', title: 'Bildirim sunucusu', items: [
      ['yeni', 'Uygulama kapalıyken de bildirim: Ayarlar > Tercihler > Hatırlatmalar > "Bildirim sunucusunu aç". Sunucu seçtiğin saatte (sabah kontrolü, takviye, tartılma günü, antrenman, su) ve yalnızca henüz yapmadığın işler için bildirim gönderir.'],
      ['yeni', 'Güvenli altyapı: yük uçtan uca şifreli (RFC 8291), VAPID imzalı (RFC 8292), ek paket yok. Yalnızca bilinen push servislerine gönderilir; en çok 5 cihaz; çıkışta ve hesap silinince abonelik silinir.'],
      ['iyi', 'Yaptığın işler bildirimi iptal eder: takviye alındıysa, tartıldıysan, kontrolü doldurduysan, antrenman yaptıysan ya da su yeterliyse bildirim gelmez. Her hatırlatma günde bir kez gönderilir.'],
      ['iyi', 'Deneme bildirimi düğmesi, bu cihazı kapatma ve bildirime dokununca uygulamayı açma. iPhone için uygulamanın ana ekrana eklenmesi (iOS 16.4+) ve https gerekir.']],
    commits: [['2ab2494', '2026-10-14 00:41', 'Bildirim sunucusu (Web Push, v0.15): uygulama kapalıyken de hatırlatma']] },
  { v: 'v0.16', d: '2026-10-14 00:55', title: 'Ürün kataloğu ve ürün arama', items: [
      ['yeni', 'Bugün > "Ürün ara": marka, ürün ya da restoran adı yaz, sonuçtan ekle; 100 g değerleri, porsiyon kalorisi ve Nutri-Score görünür. Türkçe karakterlerden bağımsız arar ("ulker cikolatali" = "Ülker Çikolatalı"), yazdıkça önek eşleşir.'],
      ['yeni', 'Katalog kurulum aracı (tools/build-catalog.mjs): Open Food Facts toplu verisini (milyonlarca ürün) sunucuda tek komutla indirip hızlı aranabilir hale getirir; varsayılan Türkiye\'de satılan ürünler, --all ile dünya. Eksik ya da tutarsız besin değerli ürünler alınmaz.'],
      ['yeni', 'Restoran menüleri: zincirlerin yayımladığı porsiyon değerlerini CSV olarak (tools/menu-sablonu.csv) ekleyebilirsin; 100 g\'a çevrilir, kalorisi makrolarla uyuşmayan satırlar atlanır.'],
      ['iyi', 'Katalog ayrı bir dosyadır (/data/catalog.db): yedekleri şişirmez, yenilenince sunucu yeniden başlamadan kullanır; yoksa uygulama eskisi gibi çalışır. 600 bin ürün ≈ 9 sn kurulum, 105 MB, arama 2–35 ms.']],
    commits: [['f65a2f3', '2026-10-14 00:53', 'Ürün kataloğu ve ürün arama (v0.16): Open Food Facts toplu verisi + restoran menüleri']] },
  { v: 'v0.17', d: '2026-10-14 01:05', title: 'Dinlenme bitince bildirim', items: [
      ['yeni', 'Set arası dinlenme süresi bitince bildirim: bildirim sunucusu açıksa sunucu süre dolunca telefona anında bildirim gönderir (ekran kilitliyken ve uygulama arka plandayken de), titreşimli.'],
      ['iyi', '+30 sn eklersen ya da Durdur dersen sunucudaki zamanlayıcı da güncellenir/iptal olur. Uygulama ekranda açıkken çift uyarı olmaması için bildirim gösterilmez (ses ve titreşim zaten çalar).'],
      ['iyi', 'Bildirim sunucusu kapalıysa: uygulama arka plandayken tarayıcı sayacı çalışıyorsa yerel bildirim gösterilir (telefon sayacı duraklatırsa gecikebilir; en sağlam yol bildirim sunucusunu açmak).']],
    commits: [['5741363', '2026-10-14 01:03', 'Dinlenme bitince bildirim (v0.17)']] },
  { v: 'v0.18', d: '2026-10-14 17:15', title: 'Kendi dinlenme süren ve alarm', items: [
      ['yeni', 'Kendi dinlenme süren: antrenman kartındaki kutuya "75", "75 sn", "1:30", "2 dk" ya da "1 dk 30 sn" yazıp Başlat\'a bas (10 sn – 15 dk). Son yazdığın süre ↺ düğmesi olarak kalır; Enter ile de başlar.'],
      ['yeni', 'Alarm gibi çalar: süre bitince uygulama açıkken Kapat\'a basana kadar (en çok 1 dk) tekrar tekrar bip; bildirim sunucusu açıkken kilitli ekranda 20 sn arayla en çok 7 kalıcı bildirim (uzun titreşim, ⏹ Durdur düğmesi). Durdur\'a basınca, bildirime dokununca ya da kaydırınca susar.'],
      ['iyi', 'Tercihler > Hatırlatmalar\'da "Dinlenme alarmı" anahtarı: kapatırsan süre bitince tek uyarı gelir. Ekran açıkken sunucu bildirimleri otomatik durur, uygulamayı açınca ekrandaki dinlenme bildirimi kalkar.'],
      ['iyi', 'Ses artık ilk dokunuşta hazırlanan tek bir ses bağlamıyla çalınır; telefonlarda süre bitince sesin çıkmama riskini azaltır. Web uygulaması telefonun yerel alarmı kadar kesintisiz çalamaz; kesin alarm için telefonun saatini kullan.']],
    commits: [['61e84c2', '2026-10-14 17:13', 'Kendi dinlenme süren + alarm gibi bildirim (v0.18)']] },
  { v: 'v0.19', d: '2026-10-14 18:55', title: 'Bildirim teşhisi ve daha geniş katalog', items: [
      ['yeni', 'Deneme bildirimi sonucu ekranda: push servisinin adı, HTTP durum kodu ve (hata varsa) açıklaması görünür; sunucu günlüğüne de yazılır. Bildirim gelmediğinde sebebi anında görülür.'],
      ['iyi', 'Ürün kataloğu artık kalorisi olup tek bir makrosu (protein/karbonhidrat/yağ) eksik ürünleri de alır; eksik değer boş kalır, uydurulmaz (aramada "–" görünür). Dört değerin hepsi şart koşmak için --strict.'],
      ['iyi', 'Katalog kurulum aracı seçilen kapsamda kaç ürün olduğunu, kaçının alındığını ve neden elendiğini (adsız, kalorisiz, 2+ makro eksik, mantıksız değer, kopya) yazar.']],
    commits: [['8c9a2a2', '2026-10-14 18:52', 'Bildirim teşhisi + daha geniş katalog (v0.19)']] },
  { v: 'v0.20', d: '2026-10-14 19:05', title: 'Bildirim durum kontrolü', items: [
      ['yeni', 'Hatırlatmalar > "Durum kontrolü" düğmesi: bildirim izni, servis çalışanı, bu cihazın aboneliği, sunucudaki kayıtlı cihaz sayısı, sürümler ve https durumunu tek ekranda gösterir; bildirim gelmeyince sorunun hangi halkada olduğu anlaşılır.'],
      ['iyi', 'Deneme bildirimine basınca anında "Gönderiliyor…" yazar ve sonuç her cihaz için ayrı satırda (servis adı, kabul etti/reddetti, HTTP kodu) çıkar; ayrıca ekranın üstünde de uyarı olarak görünür.'],
      ['fix', 'Servis çalışanı önbellek sürümü numarası düzeltildi.']],
    commits: [['77b4c5f', '2026-10-14 19:03', 'Bildirim durum kontrolü (v0.20)']] },
  { v: 'v0.21', d: '2026-10-14 19:52', title: 'Katalogda Türkiye öncelikli sıralama', items: [
      ['yeni', 'Ürün aramada Türkiye\'de satılan ürünler öne alınır; dünya kataloğunda (--all) bile Fransız bir "ayran" Türk ürününün önüne geçmez. Restoran menüleri hepsinden önce gelir.'],
      ['iyi', 'Gerçek veriyle ölçüldü: Open Food Facts\'te Türkiye etiketli 7.867 üründen yalnızca ~1.200\'ünde besin değeri var (4.999\'unda kalori yok, 1.637\'sinin adı yok). Coca-Cola, Nutella, Oreo gibi uluslararası markalar için dünya kataloğu (node tools/build-catalog.mjs --all) önerilir.'],
      ['iyi', 'Eski katalog dosyaları (Türkiye sıralaması öncesi) yeniden kurulmadan da aranmaya devam eder.']],
    commits: [['d158067', '2026-10-14 19:51', 'Katalogda Türkiye öncelikli sıralama (v0.21)']] },
  { v: 'v0.22', d: '2026-10-21 22:05', title: 'Programı değiştir (gün takası)', items: [
      ['yeni', 'Bugün ekranında antrenman kartının altında "🔁 Programı değiştir": başka günün antrenmanını yaptıysan o güne dokun (örn. bugün Pazartesi\'de Salı programını yaptın → Salı\'ya dokun). İki gün bu hafta için programlarını takas eder: bugün Salı programı, Salı da Pazartesi programı olur.'],
      ['iyi', 'Antrenman kartı, hedefler (set × tekrar @ kg), "Hepsini programdaki gibi yaptım" ve program uyumu otomatik yeni güne göre çalışır. Girdiğin setler korunur; boş hareketler yeni programa göre yenilenir. Dinlenme günüyle de takas edilebilir.'],
      ['iyi', 'Takas yalnızca o hafta (Pzt–Paz) için geçerlidir, ayarlardaki haftalık programın kendisi değişmez. "↩ Eski düzene döndür" ile geri alınır; geçmiş günlerde de kullanılabilir.']],
    commits: [['875c9e5', '2026-10-21 22:02', 'Programı değiştir: iki günün programını o hafta için takas et (v0.22)']] },
  { v: 'v0.23', d: '2026-11-08 19:50', title: 'Kardiyoda otomatik mesafe ve kalori', items: [
      ['yeni', 'Kardiyo artık mesafe sormuyor: süre + hız (+ eğim) yazınca km kendisi hesaplanır (hız × süre). Hız boş bırakılırsa türün ortalaması kullanılır (koşu 8, yürüyüş 5, bisiklet 18, eliptik/diğer 6 km/sa).'],
      ['yeni', 'Yakılan kalori tahmini MET/ACSM denklemleriyle (eğim ve kiloya göre) otomatik hesaplanır; yazarken "≈ km · ≈ kcal" önizlemesi canlı güncellenir. Yapay zekâ anahtarı gerekmez, aynı girdi hep aynı sonucu verir.'],
      ['iyi', 'Kardiyo kalorisi yalnızca kardiyo kartında, 14 günlük kardiyo özetinde, CSV\'de ve koç yorumunda görünür; en üstteki kalori ekranına ve net kaloriye eklenmez — Apple Sağlık/Kısayollar aktif enerjisiyle çift sayılmaz.'],
      ['yeni', 'Kardiyo yorumu Analiz → 🏋️ Antrenman → "Antrenmanımı yorumla" içine taşındı: son 14 günün kardiyo verisi (formülden gelen mesafe ve kalori dahil) aynı yorumda ayrı bir KARDİYO başlığıyla değerlendirilir; kardiyo için ayrı yapay zekâ düğmesi yok. Yapay zekâ sayıları yeniden hesaplamaz, sadece yorumlar. Koç yorumunun ilgili başlığı "ANTRENMAN VE KARDİYO" oldu.'],
      ['iyi', 'Kardiyo formu sadeleşti: yalnızca süre, hız ve eğim soruluyor; nabız alanı kaldırıldı. Eski kayıtlardaki nabız listeye ve CSV\'ye yine yazılır.'],
      ['iyi', 'Yönetici paneli kullanıcının yakılan kalorisini de gösterir; hedefe uyum, kullanıcının kendi ekranıyla aynı şekilde net kalori (yenen − yakılan) üzerinden hesaplanır.'],
      ['iyi', 'Apple Sağlık bağlıyken geçmiş günlerin yakılan kalorisi elle tamamlanabilir (kısayol o günü kaçırdıysa); bugünün değeri yine yalnızca Sağlık\'tan gelir, sunucu bugüne elle girişi reddeder.'],
      ['fix', 'Sağlık bağlıyken geçmiş güne girilen yakılan kalori "sync" olarak saklanır; Sağlık\'tan gelmiş gibi aynı şekilde görünür ve hesaplanır, sonraki Sağlık verisi gelirse üzerine yazar.'],
      ['fix', 'Yapay zekâ kapalıyken çıkan "Yiyeceği elle girebilirsin." ipucu artık yalnızca yemek bölümünde gösteriliyor; koç yorumu, antrenman analizi ve diğer yapay zekâ yerlerinde sadece "Yapay zekâ bu sunucuda ayarlanmamış." yazıyor.']],
    commits: [['fdee500', '2026-11-08 20:45', 'Kardiyo: otomatik mesafe/kalori + AI yorumu, yiyecek ipucu yalnizca yemekte (v0.23)']] },
  { v: 'v0.24', d: '2026-11-15 13:59', title: 'Sohbet sekmesi ve en hızlı yapay zekâ', items: [
      ['yeni', 'Alt sekmelere 💬 Sohbet eklendi: spor, beslenme, takviye, uyku ve antrenman hakkında sohbet edilebilir. Sohbet geçmişi bu cihazda saklanır.'],
      ['yeni', 'Kullanıcı yapay zekâ modelini seçmez. Sunucu her mesajda ölçülen yanıt süresi en kısa olan sağlıklı modeli otomatik seçer; model hata verirse sıradaki en hızlı model devralır.'],
      ['iyi', 'Yanıtın altında hangi sağlayıcının kaç milisaniyede cevap verdiği görünür. Profil, günlük hedefler ve o günün kalori/protein özeti sohbete bağlam olarak eklenir.'],
      ['iyi', 'Sohbet de günlük yapay zekâ hakkından bir çağrı sayılır; "Temizle" düğmesi yalnızca bu cihazdaki sohbet geçmişini siler.']],
    commits: [['d4cafbe', '2026-11-15 14:10', 'Sohbet: otomatik en hizli yapay zeka secimi (v0.24)']] },
  { v: 'v0.25', d: '2026-11-15 14:52', title: 'Sohbet oturumları ve model seçimi', items: [
      ['yeni', 'Sohbetler artık veritabanında oturum olarak saklanıyor; uygulama güncellenince ya da sunucu yeniden başlayınca silinmiyor. Sol panelden geçmiş sohbetlere dönülür, satırdaki ✕ ile oturum silinir.'],
      ['yeni', 'Sol alttaki model seçicisiyle Gemini, OpenRouter, Groq, Cerebras, Mistral ve NVIDIA modelleri seçilebilir; Auto o an ölçülen en hızlı modeli kullanır. Seçilen model hata verirse en hızlı yedek devralır.'],
      ['yeni', 'ChatGPT benzeri yeni arayüz: solda tarihe göre gruplanan oturumlar, mobilde çekmece, animasyonlu mesajlar, yazma göstergesi ve iskelet yükleme. Yanıtın altında modelin adı ve süresi küçük yazıyla görünür.'],
      ['iyi', '"Temizle" düğmesi kaldırıldı; yerine "Yeni sohbet" geldi. Sohbetten çıkınca yan panel kendiliğinden kapanır; mobilde ☰ ile açılır.'],
      ['iyi', 'Model artık boy, kilo, yaş, hedef kilo, günlük kalori/makro/su hedefi, bugünkü toplamlar, son 30 günün kilo değişimi, uyku, antrenman ve sakatlık notlarını otomatik görüyor.'],
      ['iyi', 'Eski sürümde cihazda tutulan sohbet geçmişi ilk açılışta sunucuya aktarılır; sonrasında tüm cihazlarda görünür. AI_CHAT_MODELS ile sohbet model listesi özelleştirilebilir.'],
      ['fix', 'Sohbet sayısı 200, oturum başına mesaj 600 ve mesaj uzunluğu 4.000 karakterle sınırlandı; çok uzun sohbette yeni sohbet başlatılması istenir.']],
    commits: [['78c8864', '2026-11-15 14:55', 'Sohbet: kalici oturumlar, model secimi ve yeni arayuz (v0.25)']] },
  { v: 'v0.26', d: '2026-11-15 15:46', title: 'Sohbette fotoğraf gönderme', items: [
      ['yeni', 'Sohbet giriş alanına 📷 fotoğraf düğmesi eklendi. En fazla 4 fotoğraf seçilebilir; masaüstünde panodan yapıştırma da çalışır. Fotoğraflar gönderilmeden önce tarayıcıda 1280 px JPEG\'e küçültülür.'],
      ['yeni', 'Fotoğraflı mesajda görüntü okuyabilen model (Gemini, OpenRouter, Mistral veya görüntü destekli Groq) otomatik seçilir; hiçbiri kullanılamıyorsa mesaj gönderilmeden net bir uyarı gösterilir.'],
      ['iyi', 'Fotoğraflar sohbet balonunda küçük önizlemelerle görünür ve sohbet geçmişinde kalır. Veritabanına tam boy fotoğraf değil, yalnızca küçük önizleme yazılır; disk şişmez.'],
      ['iyi', 'Mesaj metni yazmadan yalnızca fotoğrafla da soru gönderilebilir. Gönderim başarısız olursa yazı ve fotoğraflar giriş alanına geri yüklenir; model yanıtın altında adı ve süresiyle görünür.']],
    commits: [['e233ab8', '2026-11-15 15:44', 'Sohbet: fotografli mesaj gonderme (v0.26)']] },
  { v: 'v0.27', d: '2026-11-15 17:32', title: 'Tam ekran sohbet, koyu tema kontrastı ve token bütçesi', items: [
      ['iyi', 'Sohbet sekmesi tam ekrana alındı: içerik artık "sitenin içinde site" gibi kartın içinde durmuyor, üst başlık ile alt sekmeler arasındaki tüm alanı dolduruyor. Kenar boşlukları, kart çerçevesi ve gölge kaldırıldı; masaüstünde sohbet geçmişi kalıcı bir yan sütun olarak duruyor.'],
      ['iyi', 'Koyu temada model seçici listesindeki "beyaz üstüne gri" okunmuyor sorun düzeltildi: seçenekler artık uygulamanın kendi renkleriyle çiziliyor. Sistem açılır listeleri ve tarih kontrolleri de temaya uyuyor.'],
      ['iyi', 'Sohbette modele gönderilen geçmiş ~28.000 karakterden 14.000 karaktere indirildi; uzun sohbetlerde her mesajda yeniden giden token miktarı belirgin biçimde azalıyor. Ücretsiz kotalar için .env içindeki AI_CHAT_CONTEXT_CHARS (4.000-40.000) ile ayarlanabilir; eski mesajlar veritabanında kalmaya devam eder.']],
    commits: [['30e4426', '2026-11-15 16:41', 'Koyu temada acilir liste kontrasti ve sohbet gecmisi token butcesi (v0.27)'], ['170d3d7', '2026-11-15 17:30', 'Sohbet sekmesi tam ekran ve duyarli duzen (v0.27)']] },
  { v: 'v0.28', d: '2026-11-15 18:32', title: 'Sohbeti yönetimden açma/kapama', items: [
      ['yeni', 'Yönetim paneli → Sistem altına **💬 Sohbet sekmesi açık** anahtarı eklendi. Kapatınca sohbet sekmesi yönetici dahil herkesin ekranından kalkar ve asistana mesaj gönderilemez; yeniden açınca sekme ve tüm sohbetler olduğu gibi geri gelir.'],
      ['yeni', 'Kapatma yalnızca ekranda değil sunucuda da geçerli: sohbet uçları kapatıldığında isteği "Sohbet şu anda yönetici tarafından kapatılmış" diye hemen reddeder, günlük yapay zekâ hakkından hiçbir şey harcanmaz.'],
      ['iyi', 'Sohbet kapalıyken uygulama sunucuya hiç sohbet isteği göndermez. Anahtar veritabanına yazıldığı için sunucu yeniden başlasa bile kapalı kalır; istersen CHAT_ENABLED=false ile sunucuyu kapalı da başlatabilirsin.'],
      ['iyi', 'Diğer yapay zekâ özellikleri —koç yorumu, takviye ve etiket okuma— sohbet kapatılsa da çalışmaya devam eder.']],
    commits: [['113916d', '2026-11-15 18:30', 'Yonetim panelinden sohbeti acip kapatma (v0.28)']] },
  { v: 'v0.29', d: '2026-12-08 22:02', title: 'Yeni tasarım ve form kareleri', items: [
      ['iyi', 'Arayüz baştan tasarlandı: sakin premium görünüm, Geist tipografi, yumuşak katmanlar, tek vurgu rengi; açık ve koyu tema birlikte yenilendi.'],
      ['yeni', 'Bugün ekranına kalori halkası geldi; kalan kalori, hedefin yüzdesiyle birlikte tek bakışta görünüyor. Sekme geçişlerinde kayan gösterge ve kademeli kart girişi var; hareket azaltma tercihine saygı duyuluyor.'],
      ['yeni', 'Form çekme: kamerayla kısa kayıt sırasında hareketin eşit aralıklı kareleri otomatik seçilip mesaja ekleniyor; video işlenmiyor.'],
      ['iyi', 'Çoklu fotoğraflı mesajlarda model kareleri tek bir hareketin parçaları olarak değerlendirip duruş, eklem hizalaması ve tempo üzerinden form yorumu yapıyor.']],
    commits: [
      ['c866d38', '2026-12-08 22:02', 'Yeni tasarim sistemi, form kareleri ve coklu gorsel analizi (v0.29)'],
      ['9084720', '2026-12-08 22:04', 'test: changelog testi Windows ve surum notu commitleri icin duzeltildi'],
    ] },
  { v: 'v0.30', d: '2026-12-08 22:40', title: 'Analiz dönemleri ve kalori kartı', items: [
      ['fix', 'Analiz özetleri ve grafikler seçilen 7, 14 veya 30 günlük dönemi kullanıyor. Mobilde grafik göstergelerinin görünümü düzeltildi.'],
      ['iyi', 'Kalori kartının rengi hedefe yaklaştıkça değişiyor. Kalan kalori ve hedef halkası animasyonla açılıyor.'],
      ['yeni', 'Profilde son vücut yağ ölçümü gösteriliyor. Son 90 gün içindeki ölçüm kalori hedefi hesabında kullanılabiliyor.']],
    commits: [
      ['ff76fde', '2026-12-08 22:40', 'Analiz dönemlerini ve mobil göstergeleri düzelt'],
      ['b9d8514', '2026-12-08 22:55', 'Kalori kartı arka planını dinamik renklendir'],
      ['d7ed2f3', '2026-12-08 23:01', 'Yağ ölçümü ve kalori kartı animasyonu'],
    ] },
  { v: 'v0.31', d: '2026-12-08 23:13', title: 'Antrenman modu ve haftalık kalori değerlendirmesi', items: [
      ['yeni', 'Antrenman modunda hareketleri sırayla açabilir, son antrenmandaki setlerine bakabilir ve kilo ile tekrarlarını kaydedebilirsin. Geçmiş bir tarih veya farklı bir program günü de seçebilirsin.'],
      ['yeni', 'Analiz → Haftalık kilo ve kalori değerlendirmesi, son iki haftanın tartı ve yemek kayıtları yeterliyse günlük kalori hedefi öneriyor. Öneriyi onaylayınca kalori ve karbonhidrat hedefleri güncelleniyor.'],
      ['fix', 'Yağ oranı kaydı mevcut kalori hedefini koruyor. Yeni ölçüm, Profil bölümünde “Hedeflerimi hesapla”ya bastığında hesaba katılıyor.']],
    commits: [
      ['65022f8', '2026-12-08 23:13', 'Antrenman modu ekle'],
      ['3206820', '2026-12-08 23:18', 'Yağ ölçümünde kalori hedefini koru'],
      ['9a27094', '2026-12-08 23:20', 'Antrenman tarihi ve haftalık değerlendirme'],
      ['39c006c', '2026-12-08 23:25', 'Antrenman modunda program günü seçimi'],
    ] },
  { v: 'v0.32', d: '2026-12-09 20:23', title: 'Günün özeti ve yenilenen sohbet', items: [
      ['yeni', 'Günün özeti kalori, protein, su ve antrenman setlerini tek yerde gösteriyor. Aynı karttan öğün ekleyebilir veya 200 ml su kaydedebilirsin.'],
      ['iyi', 'Özet kartları sırayla açılıyor. İlerleme çubukları değer değiştikçe yumuşakça güncelleniyor ve cihazın hareketi azaltma ayarına uyuyor.'],
      ['iyi', 'Sohbet başlığı, geçmiş paneli ve mesaj alanı yenilendi. Model seçicisi ve yanıtların altındaki model bilgileri kaldırıldı. Model seçimi otomatik yapılıyor.']],
    commits: [
      ['8e1f90e', '2026-12-09 20:23', 'Ana ekran ve sohbet deneyimini yenile'],
      ['ead3462', '2026-12-10 00:04', 'Sohbetten model seçimini ve model bilgisini kaldır'],
      ['558b226', '2026-12-10 00:16', 'Günün özetine animasyon ekle'],
    ] },
  { v: 'v0.33', d: '2026-12-10 21:52', title: 'Öğünlerde tutarlı besin değerleri', items: [
      ['fix', 'Aynı referans besin ve gramaj, her öğünde aynı kalori ve makroları veriyor. Gramaj değiştiğinde değerler kayıtlı 100 g referansına göre güncelleniyor.'],
      ['iyi', 'Çiğ ve pişmiş basmati ile farklı yağ oranlarındaki kıymalar ayrı kayıtlardan hesaplanıyor. Ürün aramasında uygun çeşidi seçebilirsin.'],
      ['fix', 'Bardak ve mililitre dönüşümü kaynak ölçülerine göre düzeltiliyor. Bir bardak süt ile 200 ml süt aynı sonucu veriyor.'],
      ['yeni', 'Etiket değerlerini “Elle ekle” ile girebilirsin. Geçmiş bir öğünü güncellemek için Düzenle → Standart referansı kontrol et üzerinden yeni değeri görüp onaylayabilirsin.']],
    commits: [
      ['748fd41', '2026-12-10 21:52', 'Besin hesaplamalarını kaynak kimliği ve gramaja bağla'],
    ] },
  { v: 'v0.34', d: '2026-12-11 13:19', title: 'Akıllı Diyet ve hedef kilo', items: [
      ['yeni', 'Diyet sekmesinde profil bilgilerinle başlayan bir sihirbaz var. Kas ve güç koruma, dengeli kilo kaybı veya hedef tarih öncelikli stratejiyi seçebilirsin.'],
      ['yeni', 'Hedef tarih önceliği seçtiğin kilo ve tarihi aynen saklıyor. Gereken haftalık değişim, teorik enerji farkı ve uygulanabilir kalori hedefi ayrı gösteriliyor. Seçilen tarih güvenli sınırlar içinde mümkün görünmüyorsa en erken varış tahmini gösteriliyor.'],
      ['yeni', 'Antrenman ve dinlenme günleri için kalori ve makro hedefleri oluşturabiliyorsun. Yedi günlük menü doğrulanmış besin kayıtlarını kullanıyor. Menüde porsiyonları ve alternatifleri düzenleyebilirsin.'],
      ['yeni', 'Diyet günlüğü kendi tartı, adım, kalori ve antrenman kayıtlarını tutuyor. Bugün ve Analiz mevcut hedeflerini kullanıyor. İstersen seçtiğin günün kayıtlarını diyet günlüğüne kopyalayabilirsin.'],
      ['yeni', 'Kilo grafikleri ve haftalık rapor ilerlemeni gösteriyor. Kalori değişikliği önerileri onayınla uygulanıyor. Diyeti duraklatabilir, sürdürebilir ve önceki planlarını açabilirsin.']],
    commits: [
      ['3c02ca0', '2026-12-11 13:19', 'Bağımsız Akıllı Diyet ve hedef kilo modülünü ekle'],
    ] },
  { v: 'v0.35', d: '2026-12-11 13:53', title: 'Antrenmansız diyet planı ve yönetici ayarı', items: [
      ['yeni', 'Diyet sihirbazının Hareket ve öğün düzeni adımında “Spor yapmıyorum” seçeneği var. Kalori hesabı günlük hareketi ve adımları kullanıyor. Menü, antrenmana özel öğünler olmadan hazırlanıyor.'],
      ['yeni', 'Yönetici, Ayarlar → Yönetim → Sistem bölümünden Diyet sekmesini tüm hesaplar için açıp kapatabiliyor. Yeniden açıldığında kayıtlı diyet planları ve günlükler kullanılabiliyor.']],
    commits: [
      ['584b37c', '2026-12-11 13:53', 'Diyete antrenmansız plan ve yönetici ayarı ekle'],
    ] },
  { v: 'v0.36', d: '2026-12-13 19:44', title: 'Besin günlüğü ve güven etiketi', items: [
      ['fix', 'Bugün ekranında kaynağı doğrulanmış besinlerde güven seviyesi doğru gösteriliyor. Etiket fotoğrafı ve porsiyon tahminleri ayrı değerlendiriliyor.'],
      ['iyi', 'Diyet → Yediklerim bölümünde tükettiğin besini arayıp gramajını girebilirsin. Kalori ve makrolar kayıtlardan hesaplanıyor. Besin kaydı için diyet hedefi oluşturmak gerekmiyor.'],
      ['iyi', 'Diyet otomatik menü oluşturmuyor. Seçtiğin hedef tarih ve tahmini varış tarihi ayrı alanlarda gösteriliyor.']],
    commits: [
      ['8fcd3ee', '2026-12-13 19:44', 'Diyet günlüğünü ve ana ekranda besin güvenini güncelle'],
    ] },
  { v: 'v0.37', d: '2026-12-13 20:04', title: 'Kalori hedefleri ve günlük toplamlar', items: [
      ['fix', 'Bugün, Analiz ve yönetici günlük görünümü artık aynı kalori hesabını kullanıyor. Hareket payı hedefe dahilse aktif kalori ikinci kez düşülmüyor.'],
      ['fix', 'Hedefler yeniden hesaplanırken son tartı, bazal harcama ve makro hesabında birlikte kullanılıyor. Uzak hedef tarihleri gereğinden büyük kalori açığı oluşturmuyor.'],
      ['fix', 'Diyet günlüğüne kopyalanan takviyelerin kalori ve makroları birlikte aktarılıyor. USDA enerji dönüşümü ve ürün verilerindeki ondalık sayılar düzeltiliyor.'],
      ['iyi', 'Diyet varış tahmini, kilo değiştikçe enerji harcamasını yeniden hesaplıyor. Hedef kilo ve tarih korunuyor.']],
    commits: [
      ['ccc5985', '2026-12-13 20:04', 'Kalori hedeflerini, aktiviteyi ve besin toplamlarını düzelt'],
    ] },
  { v: 'v0.38', d: '2026-12-13 20:57', title: 'Yumurta ve mikro besin hesabı', items: [
      ['fix', 'Yumurta akı, sarısı ve tam yumurta ayrı hesaplanıyor. Kolesterol ve diğer besin değerleri porsiyon gramajına göre ölçekleniyor.'],
      ['iyi', 'Kaynağın bildirmediği vitamin ve mineraller eksik veri olarak gösteriliyor. Günlük referans değerleri ve güvenli üst sınırlar ayrı değerlendiriliyor.'],
      ['iyi', 'Geçmiş öğünlerde kaynağı kontrol edip düzeltme yapabilir ve önceki kaydı geri yükleyebilirsin.']],
    commits: [
      ['61f554f', '2026-12-13 20:57', 'Besin hesabını ve mikro besin referanslarını düzelt'],
    ] },
  { v: 'v0.39', d: '2026-12-14 20:49', title: 'Öğün ayrıştırma ve referans eşleşmesi', items: [
      ['fix', 'Aynı satıra yazılan adetli ve gramajlı besinler ayrı kalemlere ayrılıyor. Yazdığın kesin gramaj fotoğraflı öğünlerde de kullanılıyor.'],
      ['iyi', 'Tam eşleşen referanslar otomatik uygulanıyor. Sık yenen besin kısayollarında kaynak ve porsiyon eşleşmesi iyileştirildi.'],
      ['fix', 'Basmati pirincin kısa yazımları çiğ ve pişmiş çeşitlere göre ayrılıyor.']],
    commits: [
      ['fff023f', '2026-12-14 20:49', 'Fotoğraflı öğünlerde doğrulanmış besin kaydını koru'],
      ['5e98873', '2026-12-14 20:57', 'Aynı satırdaki adetli ve gramajlı besinleri ayır'],
      ['850d722', '2026-12-14 21:07', 'Tam besin referanslarını otomatik uygula'],
      ['48a9293', '2026-12-15 18:38', 'Öğün ayrıştırmasını ve kısayollardaki besin referanslarını düzelt'],
      ['c198be1', '2026-12-15 19:39', 'Basmati kısa yazımlarını doğru besin profiline bağla'],
    ] },
  { v: 'v0.40', d: '2026-12-16 21:26', title: 'Besin güveni ve tavuk çeşitleri', items: [
      ['iyi', 'Tavukta çiğ gramaj ve fırın, ızgara ya da kızartma gibi pişirme yöntemleri ayrı kayıtlardan hesaplanıyor.'],
      ['iyi', 'Orta ve düşük güvenin gerekçesi hesaplama önizlemesinde gösteriliyor. Öğün kaydedildiğinde açıklama kapanıyor.']],
    commits: [
      ['7f1ca76', '2026-12-16 21:26', 'Besin güven düzeylerini gerekçeleriyle göster'],
      ['d1b4d11', '2026-12-16 21:37', 'Besin güven açıklamasını önizlemeyle sınırla'],
    ] },
  { v: 'v0.41', d: '2026-12-19 18:30', title: 'Otomatik aktif kalori ve güncel besin kaynakları', items: [
      ['iyi', 'Sağlık’tan gelen veya elle kaydedilen aktif enerji, o günün kalan kalorisine otomatik ekleniyor. Hesap kayıtlı kalori hedefini kullanıyor.'],
      ['fix', 'Sağlık eşitlemesi geciken veriyi bekliyor. Aktarım sonucu gösteriliyor ve 0 kcal geldiğinde mevcut kayıt korunuyor.'],
      ['iyi', 'Yeni besin hesaplamaları önce USDA ve Open Food Facts kayıtlarını kullanıyor. Eşleşme bulunamazsa yapay zekâ sonucu tahmin olarak gösteriliyor.'],
      ['fix', 'Open Food Facts ürün araması güncellendi. Markasız kaşarda kullanılan örnek ürün gösteriliyor. Yarım yağlı ve eski kaşar ayrı eşleştiriliyor.'],
      ['iyi', 'Önizlemede “Neden orta?” ve “Neden düşük?” başlıkları güven düzeyinin gerekçesini gösteriyor.']],
    commits: [
      ['068910a', '2026-12-19 18:30', 'Besin aramasını ve Sağlık kalori eşitlemesini düzelt'],
      ['3b8c114', '2026-12-19 18:49', 'Eşleşen besin referanslarını otomatik uygula'],
    ] },
  { v: 'v0.42', d: '2026-12-20 11:54', title: 'USDA ile besin takibi', items: [
      ['fix', 'Yeni yemek hesaplamaları USDA FoodData Central verisini kullanıyor. Uygun kayıt bulunmazsa yapay zekâ tahmini gösteriliyor.'],
      ['fix', 'Markasız, gramajı belli USDA eşleşmeleri yüksek güvenle gösteriliyor. Çiğ beyaz, pişmiş beyaz ve çiğ esmer basmati ayrılıyor.'],
      ['iyi', 'Ayrı Akıllı Diyet modülü kaldırıldı. Önceki diyet planları ve günlükler veritabanında saklanıyor.']] },
];
