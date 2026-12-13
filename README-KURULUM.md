# Spor Hocam: Coolify kurulum rehberi

Tek bir Docker uygulaması: sunucu (hesaplar, veriler, yapay zekâ) + arayüz (telefona yüklenebilir PWA).
Veriler SQLite dosyasında, yapay zekâ çağrıları sunucu üzerinden gider; API anahtarı tarayıcıya hiç inmez.

## Paket içeriği
```
server.js            sunucu (bağımlılık yok, sadece Node.js 22.13+)
public/              arayüz, manifest, servis çalışanı, ikonlar
Dockerfile           Coolify bu dosyayla derler (ARM64 ve AMD64 uyumlu)
.env.example         ortam değişkenleri örneği
refdb.js            USDA + Open Food Facts araması, birim dönüşümü, eşleştirme
sleep.js            Apple Sağlık uyku parçalarını (evre, başlangıç, bitiş) gecelere çevirir
test/*.test.mjs      testler:  node test/server.test.mjs, test/ref.test.mjs, test/admin.test.mjs, test/persist.test.mjs, test/health.test.mjs, test/sleep.test.mjs
```

## 1) GitHub'a yükle
1. github.com'da **özel (private)** yeni bir depo aç (örn. `spor-hocam`).
2. Bu klasörün içindekileri depoya yükle (`.env` dosyası yükleme, zaten `.gitignore`'da):
   ```
   git init && git add . && git commit -m "ilk sürüm"
   git branch -M main
   git remote add origin git@github.com:KULLANICI/spor-hocam.git
   git push -u origin main
   ```
3. Coolify'a depoya erişim ver: *Sources → GitHub App* ile ya da depoya *Deploy Key* ekleyerek.

## 2) Coolify'da uygulamayı oluştur
1. **Project → New Resource → Private Repository (GitHub App / Deploy Key)** → depoyu ve `main` dalını seç.
2. **Build Pack: Dockerfile** seç.
3. **Ports Exposes: `3000`**.
4. **Domains:** `https://spor.SENIN-ALAN-ADIN.com` (DNS'i sunucu IP'sine yönlendirdin; Coolify sertifikayı otomatik alır).
5. **Persistent Storage → Add (Volume):** Name `spor-data`, **Destination Path `/data`**.
   > Bunu deploy etmeden ÖNCE ekle. Eklemezsen her güncellemede veritabanı silinir.
   > Sohbet oturumları, mesajlar ve fotoğraf önizlemeleri de `/data/spor.db` içindedir; güncellemelerde aynı volume'u yeniden bağla. `/data/backups` aynı volume'da tutulur, ayrıca harici yedek alın. Volume'un varlığını Coolify üzerinden doğrulamadan sohbetlerin deploy sonrasında korunacağını varsayma. Sohbette kullanıcı başına en fazla 200 oturum ve oturum başına 600 mesaj sınırı vardır.
6. **Environment Variables:** `.env.example` içindekileri gir. En az:
   - `INVITE_CODE`: uzun, tahmin edilmesi zor bir kod (kayıt olurken istenir)
   - `GEMINI_API_KEY`: https://aistudio.google.com/apikey adresinden ücretsiz
   - `AI_CHAIN`: model sırası (aşağıya bak)
   - `USDA_API_KEY`: ücretsiz, genel besinlerin gerçek değerleri için (bölüm 5'e bak)
   - `OFF_CONTACT`: Open Food Facts'e gönderilen kimlik için iletişim bilgin
7. **Health Check** (isteğe bağlı): yol `/api/health`, port `3000`. (Dockerfile'da zaten tanımlı.)
8. **Deploy**. Günlüklerde şu satırı görmelisin:
   `Kayıt modu: invite | yapay zekâ: açık | zincir: ...`

## 3) İlk kullanım
1. Siteyi aç → **Hesap oluştur** (davet kodunu gir) → **kurtarma kodunu bir yere yaz**. Şifreni unutursan hesabı sadece bu kodla açarsın, e-posta ile sıfırlama yok.
2. Diğer 2-3 kişiye siteyi ve davet kodunu ver; herkes kendi hesabını açar. Herkesin verisi ayrıdır.
3. **Eski claude.ai sürümünden veri taşımak:** eski sitede *Ayarlar → Veri → Yedeği indir*; yeni sitede *Ayarlar → Veri → Yedekten yükle*.
4. **Telefona yükle:** Android Chrome'da menü → *Ana ekrana ekle / Uygulamayı yükle*. iPhone Safari'de Paylaş → *Ana Ekrana Ekle*. (HTTPS gerekir; Coolify bunu sağlar.)

## 4) Yapay zekâ modeli ve maliyet
`AI_CHAIN` soldan sağa denenir; ilk model hata verirse ya da ücretsiz kotası dolarsa sıradakine geçilir:
```
AI_CHAIN=gemini:gemini-3.1-flash-lite,gemini:gemini-3.5-flash-lite,gemini:gemini-3.5-flash,groq:openai/gpt-oss-120b,groq:openai/gpt-oss-20b,groq:qwen/qwen3.8-27b,openrouter:openrouter/free
```
- **Model adlarını doğrula** (Google adları değiştirir): `python test_models.py --key ANAHTAR --list`
- Gemini 3.8 Flash denemek için: `gemini:gemini-3.8-flash` (ücretsiz katman günlük limiti çok düşük olabilir, ücretli fiyat 1 Ocak 2027'de iki katına çıkıyor).
- Ücretsiz modellere düşmek için OpenRouter: `OPENROUTER_API_KEY` gir ve zincire `openrouter:MODEL_ADI:free` ekle.
- **NVIDIA (DeepSeek) yedeği:** `NVIDIA_API_KEY` (https://build.nvidia.com) tanımlayıp zincirin SONUNA `nvidia:deepseek-ai/deepseek-v4.1-flash` ekleyebilirsin. Bu bir metin modelidir: fotoğraflı isteklerde otomatik atlanır. Ücretsiz uç noktada cevap 1-2 dakika sürebilir (gerçek ölçüm: ~117 sn), bu yüzden yalnızca diğer modeller başarısız olursa devreye girmesi için en sona konur. Doğruluğu gerçek bir yemek isteğinde doğrulandı (haşlanmış yumurta 155 kcal/100 g).
- **Sohbette seçilebilen modeller:** `AI_CHAT_MODELS` ile sohbet ekranındaki model listesine ek modeller verilir (virgülle `sağlayıcı:model`). Tanımlanmazsa varsayılan ek liste kullanılır: `nvidia:deepseek-ai/deepseek-v4.1-flash,mistral:open-mistral-nemo,mistral:mistral-small-latest,cerebras:llama3.3-70b`. Anahtarı tanımlı olmayan sağlayıcılar listede görünmez; boş bırakılırsa yalnızca `AI_CHAIN` içindeki modeller seçilebilir.
- **Maliyeti düşüren şeyler:** ortak önbellek (aynı soru ikinci kez API'ye gitmez), kişi başı günlük limit (`AI_DAILY_LIMIT_PER_USER`, varsayılan 80), herkes için toplam limit (300). Kota dolunca yiyecek elle girilebilir; uygulama yapay zekâsız da çalışır.
- Hassas mod (2. denetim adımı) çağrı sayısını iki katına çıkarır; Ayarlar → Tercihler'den kapatılabilir.

## 5) Besin kaynakları ve hesaplama

1. Yazıyla girilen ve yerel tabloda açıkça eşleşen kalemler yapay zekâ çağrısı olmadan hesaplanır. Yerel kaynaklar USDA FoodData Central SR Legacy, basmati çeşitleri için CoFID 2021 ve markalı Tilda kaydı için üretici etiketidir. Ürün araması çiğ, pişmiş ve yağ oranı farklı kayıtları listeler.
2. Dış aramadaki USDA ve Open Food Facts adayları adla sıralanır. Barkod bire bir bir ürünü seçer. Adla bulunan aday için önizlemede ürünü ve hazırlanma şeklini kontrol edip kaynağı seç. Etiket değerlerini **Elle ekle** ile girebilirsin. Eşleşmeyen kalemlerin yapay zekâ sonucu tahmin olarak işaretlenir.
3. Kaynak kimliği ve 100 g değerleri SQLite içindeki `food_profiles` tablosunda saklanır. Öğün, kaynağın anlık kopyasını ve porsiyonunu içerir. Gramaj değiştiğinde sunucu ve tarayıcı aynı hesapla bütün değerleri günceller. Enerji denetimi kaynak kalorisini değiştirmez.

Eski öğünler ilk açılışta dönüştürülmez. Tek tek düzeltmek için **Öğünler → Düzenle → Standart referansı kontrol et** yolunu kullan. Kaynak ve yeni değer onaylandıktan sonra seçili kayıt güncellenir. İlk şema değişikliğinde mevcut veritabanı yedeği alınamazsa uygulama yükseltmeyi durdurur. Salt okunur bir inceleme için veritabanı kopyası üzerinde `node tools/audit-foods.mjs /yol/spor.db /yol/catalog.db` çalıştırılabilir. Dosya yolu vermezsen araç yalnızca paketle gelen kaynakları inceler.

**Barkod ve kamera:**
- **Barkod tarama her cihazda çalışır.** Tarayıcının yerleşik okuyucusu (Chrome/Android) varsa o, yoksa uygulamayla gelen ZXing okuyucusu (bilgisayar, iPhone Safari dahil) kullanılır. Kontrol hanesi geçmeyen (yanlış okunmuş) barkod reddedilir ve aynı kod üst üste iki okumada görülmeden kabul edilmez. Canlı tarama zorlaşırsa "Fotoğraftan oku" ile barkodun fotoğrafı seçilebilir; numara elle de yazılabilir.
- **Kamerayla fotoğraf:** Bugün sekmesinde "🍽 Yemek fotoğrafı" ve "🏷 Etiket fotoğrafı" düğmeleri uygulama içi kamerayı açar (deklanşör + galeriden seçme).
- **Yemek fotoğrafı** yapay zekâya porsiyonu tabak/çatal/bardak gibi referans nesnelerle ölçtürür; gram tahmini bir aralıkla ("140–230 g") ve "fotoğraftan tahmin" uyarısıyla gösterilir, güven en fazla "orta" olur. Miktarı tartıyla düzelttiğinde değerler güncellenir. Görüntülü yemek işleri "complex" model zincirini (`AI_CHAIN_COMPLEX`) kullanır; Yemek fotoğrafında bulunan adaylar önizlemede seçilebilir. **Etiket fotoğrafında** değerler etiketten okunur, referans araması yapılmaz.

Sınırlar: USDA'da Türk yemekleri yoktur, onlar yapay zekâ tahmini + senin "Ürünlerim" kayıtlarınla gelir. Open Food Facts topluluk verisidir; eksik ya da hatalı kayıt olabilir, bu yüzden önizlemede "etiketle karşılaştır" uyarısı çıkar. Referanstan gelen kalemlerde kaynakta bulunmayan besin değerleri belirtilir; o değerler toplamlara dahil edilmez (tahmin yürütülmez). Aramalar sunucuda 30 gün önbelleğe alınır; Open Food Facts'in dakikadaki istek sınırına uyulur.

### Akıllı Diyet ve hedef kilo

- **Diyet** sekmesinde sihirbazı aç. Profildeki yaş, boy, cinsiyet ve hedef, son tartı, uygun yağ ölçümü ve yeterli adım kaydı varsa başlangıç önerisi olarak doldurulur. Antrenman günleri mevcut programdan veya son haftanın kayıtlarından doldurulur ve düzenlenebilir. Planın kalori ve makro hedefleri Diyet sekmesinde kullanılır. Bugün ve Analiz kendi hedefleriyle çalışır.
- Hareket düzeyi adımında **Spor yapmıyorum** seçilirse kalori hedefi hesabı günlük hareket ve adımlarla yapılır.
- Yönetici, **Ayarlar → Yönetim → Sistem → Diyet sekmesi açık** ayarı ile Diyet erişimini tüm hesaplar için yönetebilir. Özellik yeniden açıldığında planlar ve günlükler kullanılabilir.
- Bazal harcama Mifflin–St Jeor ile hesaplanır: `10 × kilo + 6,25 × boy − 5 × yaş + cinsiyet sabiti` (erkek +5, kadın −161). Harcama tahmini bazal değer × antrenman dışı aktivite katsayısı (1,20–1,50), 3.000'in üzerindeki sınırlı adım payı ve haftaya dağıtılmış antrenman payından oluşur. İlk teori `kilo farkı × 7.700 / kalan gün` hesabıdır. Öngörü, seçilen kalori hedefini değişen bazal harcama ve hareket paylarıyla karşılaştırır, en fazla %8 metabolik uyumu hesaba katar ve ilerlemeyi uygulanabilir sınırlar içinde simüle eder.
- Kayıp hızı stratejiye göre haftada vücut ağırlığının en çok %0,4 / %0,6 / %0,8'iyle sınırlanır. Azami açık sırasıyla 350 / 500 / 650 kcal ve tahmini harcamanın %15 / %20 / %22'si ile de sınırlıdır. Asgari alım bazal hız, 1.500 / 1.400 kcal eşiği ve makro alt sınırlarından en yükseğidir. Risk taraması, yaş ve BKİ sınırları plan oluşturulmadan sunucuda denetlenir. Bu sınırlar kişiye özel tıbbi güvenlik değerlendirmesi değildir.
- Protein hedefi antrenman ve stratejiye göre 1,4–2 g/kg aralığında hesaplanır. Yağ hedefi için bir alt sınır uygulanır, karbonhidrat 4/4/9 enerji hesabını tamamlar ve lif hedefi yaklaşık 14 g/1.000 kcal'dir. Menü makroları, porsiyon ve kaynak bileşimine göre hedeflerden bir miktar farklı olabilir.
- **Yediklerim** bölümünde hedef oluşturmadan da tükettiğin besini arayıp gramajıyla kaydedebilirsin. Besin profili ve gramajdan kalori ve makrolar hesaplanır. Aynı öğüne ait besinlere aynı öğün adını verirsen öğün toplamı da gösterilir. Besin kaydı olan günlerde toplam ve haftalık rapor bu kayıtları kullanır. Elle girilen veya takipten kopyalanan günlük toplam yalnızca besin kaydı olmayan günlerde kullanılır.
- Kullanıcının seçtiği kilo ve hedef tarih planda aynen saklanır. Kalan süreye göre teorik haftalık kilo değişimi ve enerji farkı ayrı gösterilir. Hedef tarih önceliğinde, tahminin zamanında varmasını sağlayan en küçük güvenli enerji farkı aranır. Süre yetmiyorsa uygulanabilir kalori hedefi ve en erken varış tahmini ayrı gösterilir. Diğer stratejiler kendi başlangıç hızlarını kullanır.
- Haftalık rapor bugün hariç iki 7 günlük dönemin her birinde en az 3 tartı ve 5 kalori kaydı arar. Diyet günlüğündeki kaloriye uyum, adımlar, performans puanı ve varsa karşılaştırılabilir setler değerlendirilir. Uygulanabilir bir değişiklik varsa en fazla 100 kcal önerilir. Onay, önceki hedefi geçmişte saklar.
- Programlar `diet_programs`, günlük kayıtlar `diet_checkins` tablosunda hesaba göre saklanır ve tam SQLite yedeğine dahildir. İlk açılışta mevcut veritabanı şemadan önce yedeklenir. Daha önce diyet planı kullanan hesaplarda önceki günlük takip geçmişi bir defalık kopyalanır. Sonrasında Diyet günlüğüne elle giriş yapılabilir veya **Takipten kopyala** ile seçili günün eksik alanları doldurulabilir.
- Birim ve HTTP testleri için `node --test test/diet.test.mjs`. Mobil E2E testi `node test/browser/diet.e2e.mjs` ile çalışır. Playwright ayrı bir test ortamında bulunmalı. `PLAYWRIGHT_MODULE` ve `CHROMIUM_BIN` ile mevcut araçlara işaret edebilirsin.

### Antrenman günlüğü ve güç takibi
- **Bugün ekranı:** Kart her gün "Bugün antrenman yaptın mı?" diye sorar (🏋 Yaptım / 😴 Dinlenme günü); cevaplanana kadar kart görünür kalır. *Yaptım* deyince hareket seçilir (daha önce girdiklerin + ~40 yaygın hareket önerilir, yenisini de yazabilirsin), her hareket için set satırları girilir: **kg × tekrar**. Önceki antrenmandaki değerler "Geçen sefer" olarak gösterilir, *↺ Kopyala* ile tek dokunuşta doldurulur (kendiliğinden doldurulmaz, yanlış veri girmesin diye). Ağırlıksız hareketlerde kg boş bırakılır.
- **Giriş (tek satır):** Her hareket için **Set × Tekrar @ Kilo (kg)** yazılır (örn. 3 × 8 @ 60 kg); set sayısı, tekrar ve kilo ayrı kutulardır. Hareketi daha önce yaptıysan set sayısı ve kilo geçen seferden önceden dolar. **🔥 Tükeniş (isteğe bağlı):** tükenişe gittiysen son sette kaç tekrar yaptığını yaz (örn. 3 × 8, son set tükeniş 11 tekrar); son set 🔥 işaretli kaydedilir. Setler birbirinden çok farklıysa *Setleri ayrı ayrı gir* ile her seti ayrı yazabilir, her sette 🔥 düğmesiyle tükenişi işaretleyebilirsin. Tekrar yazılmayan set kayda sayılmaz.
- **Program (Ayarlar → Program):** Haftanın her günü için *Dinlenme* ya da *Antrenman* seçilir; antrenman günlerine ad (örn. Push) ve hareketler yazılır; her hareket için **set × tekrar @ kg** hedefi girilir (hepsi isteğe bağlı, kilo ve tekrar sonradan da güncellenir). O gün Bugün ekranı hareketleri ve set satırlarını kendisi ekler, **kilo programdaki değerle önceden dolar**, tekrar kutusunda hedef ipucu görünür; *✅ Hedefteki gibi* / *Hepsini programdaki gibi yaptım* ile tek dokunuşta tekrarlar da doldurulur, farklı yaptıysan satırı düzeltirsin; dinlenme günlerinde antrenman sormaz. Planlı bir günü yapmazsan *⏭ Yapmadım* ile işaretlenir (program uyumunu hesaplamak için). Hiç antrenman günü seçilmezse eski davranış: her gün "antrenman yaptın mı?" sorulur. Program, eski sürümlerin ezmemesi için ayrı bir `plan` kaydında tutulur; başlangıç tarihinden önceki günler programa göre yorumlanmaz.
- **Analiz → Güç:** *Haftalık analiz* (son 7 gün, önceki 7 güne göre: ortalama güç değişimi örn. **+%7,7**, hareket hareket "geçen hafta 55×8 → bu hafta 60×8", **kilo değişimi** (en yüksek ve ortalama çalışma kilosu), **🔥 tükeniş seti** karşılaştırması ("60×8🔥 → 60×11🔥"), hacim, antrenman günü sayısı, son 4 haftanın güç değişimi), *Program hedefleri* (hedef set × tekrar @ kg ile son antrenman: ✅ tuttu / ⬆ aştın / ⚠ altında), *Program uyumu* (son 4 hafta: planlı/yapılan/atlanan/boş), *Genel değerlendirme* (kaç hareket güçlendi, en çok ilerleyen/gerileyen, kalori açığında güç korunuyor mu), *Haftalık hacim* grafiği, *Tüm hareketler* tablosu ve seçili hareketin ayrıntısı + "sonraki antrenman" önerisi. İsteğe bağlı *Antrenmanımı yorumla* düğmesi (yapay zekâ anahtarı gerekir) programı, uyumu ve gelişimi birlikte yorumlar. Hareket başına tahmini 1RM (Epley: kg × (1 + tekrar/30), 12 tekrarın üstü 12 sayılır; ağırlıksız harekette en iyi set tekrarı), rekor, grafik, son 5 antrenman, son 4 hafta ile önceki 4 haftanın karşılaştırması ve 3 antrenmandır rekor geçilmediğinde durağanlık uyarısı. Yeni rekor kırınca Bugün kartında 🎉 rozeti çıkar. Koç yorumu da antrenman verisini görür.
- **Veri:** Günün kaydında yeni bir `lift` alanı olarak tutulur; yemek, su, kilo ve takviye alanlarına dokunmaz. Eski sürümden kalan `workouts` ve `programs` alanları kullanılmaz, silinmez. Kullanıcının JSON yedeğine ve veritabanı yedeğine dahildir.

### Kardiyo kaydı
- **Bugün ekranı:** 🏃 kartında tür (koşu, yürüyüş, bisiklet, yüzme, kürek, eliptik, HIIT) ve süre (dk) girilir. **Mesafe (km) yazılmaz; nabız istenmez.** Tüm türlerde **hız (km/sa)** ve **eğim (%)** alanları sorulur; eğim özellikle koşu bandı ve yürüyüş için kullanılır, ikisi de boş bırakılabilir. Hız boş bırakılırsa türün ortalama hızı kullanılır (koşu 8, yürüyüş 5, bisiklet 18, eliptik/diğer 6 km/sa).
- **Otomatik hesap:** Mesafe = hız × süre. Yakılan kalori MET/ACSM denklemleriyle, eğim ve varsa profil/son kilo kaydındaki kiloyla tahmin edilir. Formun altındaki canlı önizleme (`≈ km · ≈ kcal`) yazarken güncellenir. Yapay zekâ anahtarı gerekmez.
- **Gösterim:** Kayıtlar tempo (dk/km ya da /100 m), hız, eğim ve **≈ kcal** ile listelenir (eski kayıtlarda nabız varsa görünmeye devam eder). Analiz → Kardiyo (14 gün) haftalık seans/süre/mesafe/kalori özetini verir.
- **Kalori ayrımı:** Kardiyo kalorisi **yalnızca kardiyo kartında, haftalık kardiyo özetinde, CSV'de ve koç yorumunda** görünür. En üstteki kalori ekranına, net kaloriye, Apple Sağlık aktif enerjisine veya `burnOf`/`HB` akışına **eklenmez**; böylece Kısayollar'dan gelen aktif enerjiyle çift sayılmaz.
- **Yapay zekâ yorumu:** Kardiyo için ayrı bir yorum düğmesi yoktur; Analiz → 🏋️ Antrenman → **Antrenmanımı yorumla** son 14 günün kardiyo verisini de (formülden gelen mesafe ve tahmini kcal dahil) gönderir ve yorumda ayrı bir **KARDİYO** başlığı açar. Yapay zekâ sayıları yeniden hesaplamaz, yalnızca yorumlar. Genel **Koç yorumu** da kardiyo verisini ve kalori ayrımını görür.
- **Veri:** Günün kaydındaki `cardio` dizisinde `{t,min,km,speed,incline,hr,kcal}` olarak tutulur (eski kayıtlarda `km`, `speed`, `incline`, `kcal` eksik olabilir); yemek, su, kilo ve antrenman alanlarına dokunmaz. CSV'de **Kardiyo** düğmesi her seansı ayrı satırda indirir; koç yorumu ve günlük özet de bu ayrıntıları görür.

### Sohbet (kalıcı oturumlar, model seçimi ve fotoğraf)
- **Nerede:** Alt sekmelerde **💬 Sohbet**. Sol panelde geçmiş sohbetler tarihe göre gruplanır (Bugün, Dün, Son 7 gün, Son 30 gün, Daha eski). **＋ Yeni sohbet** yeni oturum açar; satırdaki ✕ oturumu siler. Mobilde panel bir çekmece olarak açılır ve sohbetten çıkınca kendiliğinden kapanır.
- **Açıp kapama:** Yönetim paneli → **Sistem** sekmesindeki **💬 Sohbet sekmesi açık** kutusu sohbeti tamamen kapatır. Kapatınca sekme yönetici dahil herkesin ekranından kalkar, sohbet uçları `503 chat_disabled` döner ve sunucuya hiç istek gitmez. Sohbetler silinmez; yeniden açınca aynı şekilde geri gelir. Diğer yapay zekâ özellikleri (koç yorumu, takviye ve etiket okuma) bundan etkilenmez. Ortam değişkeni `CHAT_ENABLED=false` kurulursa sohbet kapalı başlar; panelde yapılan değişiklik her zaman önceliklidir.
- **Saklama:** Sohbetler kullanıcıya ait `chat_sessions` / `chat_messages` tablolarında SQLite'ta tutulur. Uygulama güncellenince ya da sunucu yeniden başlatılınca silinmez. Kullanıcı başına en fazla 200 oturum ve oturum başına 600 mesaj saklanır; tek mesaj en fazla 4.000 karakterdir.
- **Fotoğraf:** Giriş alanının solundaki 📷 düğmesiyle en fazla 4 fotoğraf eklenir (masaüstünde panodan yapıştırma da çalışır). Fotoğraflar gönderilmeden önce tarayıcıda 1280 px JPEG'e küçültülür; veritabanına yalnızca küçük önizlemeleri yazılır. Fotoğraflı mesajda görüntü okuyabilen bir model (Gemini, OpenRouter, Mistral, görüntü destekli Groq) otomatik seçilir; hiçbiri yoksa uyarı verilir. Desteklenen türler JPEG/PNG/WebP'dir.
- **Model seçimi:** Sunucu, o an ölçülen yanıt süresi en kısa olan sağlıklı modeli otomatik seçer. Çağrı başarısız olursa sıradaki uygun model devralır.
- **Bağlam:** Profil (boy, kilo, yaş, hedef kilo), günlük kalori/makro/su hedefi, o günün toplamları, son 30 günün kilo değişimi, son uyku süresi, bugünkü antrenman ve sakatlık/ağrı notları isteme otomatik eklenir.
- **API ve sınırlar:** `POST /api/chat` gövdesi `{"sessionId":"cs…","content":"...","context":"...","model":"auto","images":[{"mime":"image/jpeg","data":"..."}],"thumbs":["data:image/jpeg;base64,..."]}`; `sessionId` yoksa yeni oturum açılır. `images` modele gidecek tam boy görsellerdir (en fazla 4, dilim başına ~4 MB base64); `thumbs` veritabanında saklanan küçük önizlemelerdir. Cevap `{"sessionId":"cs…","session":{...},"userMessage":{...},"message":{"content":"...","model":"gemini:...","ms":842}}`. `GET /api/chat/sessions` oturumları ve model kataloğunu (`models`, her modelde `image` bayrağı), `GET /api/chat/sessions/:id` geçmişi verir; `DELETE /api/chat/sessions/:id` oturumu siler. Eski cihazdaki `localStorage` geçmişi ilk açılışta `POST /api/chat/import` ile bir kez sunucuya taşınır. `.env.example` içindeki `AI_CHAT_CONTEXT_CHARS` ile sohbette modele gönderilen geçmişin azami karakteri (varsayılan 14.000, 4.000-40.000) ayarlanır; küçük tutmak ücretsiz kotaların token bütçesini korur. Modele son 30 mesaj gönderilir; daha eski mesajlar veritabanında kalır. Sohbet de günlük yapay zekâ hakkından bir çağrı sayılır.

### Apple Sağlık ile yakılan kalori (iPhone)
Safari/PWA iPhone'un Sağlık verisini doğrudan okuyamaz; bu yüzden iPhone'un **Kısayollar** uygulaması her gün aktif enerjiyi sunucuya gönderir.
- **Kullanım:** Bugün ekranındaki **🔄 Sağlık'tan çek** düğmesi (yalnızca iPhone/iPad'de görünür) `shortcuts://run-shortcut?name=Spor%20Hocam%20Saglik` ile iPhone'daki aynı adlı kısayolu çalıştırır. Kısayol Sağlık'tan okuyup aşağıdaki isteği sunucuya gönderir; uygulamaya dönünce değer kendiliğinden güncellenir. Telefon açıkken çalıştığı için kilitli telefon sorunu olmaz.
- **Kurulum (bir kez):** *Ayarlar → Sağlık → Anahtar üret*, sonra aynı sayfadaki adımlarla Kısayollar'da `Spor Hocam Saglik` adlı kısayolu oluştur (Sağlık Örneklerini Bul → İstatistikleri Hesapla → Tarihi Biçimlendir → URL İçeriklerini Al). İstersen aynı kısayolu günlük otomasyona da bağlayabilirsin.
- **Gönderilen istek:** `POST https://SENIN-ALAN/api/health-sync`, başlık `Authorization: Bearer ANAHTAR`, gövde `{"kcal": 300, "date": "2026-10-06", "steps": 8200}`. `date` ve `steps` isteğe bağlıdır; tarih son 7 gün içinde olabilir.
- **Hesap:** Net kalori, yenen kaloriden kayıtlı aktif enerjinin çıkarılmasıyla gösterilir. Hedef hareket payını içeriyorsa kalan kalori `hedef − yenen` hesabını kullanır. Hedef hareketsiz bazla kaydedildiyse kalan kalori `hedef − net` olur. Bugün, Analiz ve yönetici günlük görünümü hedefe uyumu aynı kuralla hesaplar.
- **Çift sayım uyarısı:** Profildeki aktivite düzeyi hedefe zaten günlük hareket payı ekler. *Ayarlar → Sağlık → Hedefi hareketsiz bazdan hesapla* açılınca *Hedeflerimi hesapla* aktivite çarpanını 1,2 alır; yakılan kalori ayrıca eklenir. Elle değiştirdiğin hedef yeniden hesaplamada ezilir, bu yüzden otomatik uygulanmaz.
- **Elle giriş:** Apple Sağlık bağlı değilken Bugün ekranında 🔥 düğmesiyle girilir. Sağlık bağlanınca (anahtar üretilince) **bugün** için elle giriş kapanır; bugünün değeri yalnızca *🔄 Sağlık'tan çek* ile gelir. **Geçmiş günlerde** ise 🔥 düğmesi çıkar: kısayol o günü kaçırdıysa değeri elle tamamlayabilirsin. Böyle girilen değer `src: sync` olarak saklanır ve Apple Sağlık'tan gelmiş gibi aynı gösterim ve hesaplarla kullanılır; sonradan Sağlık verisi gelirse üzerine yazılır. Sağlık bağlıyken bugüne elle giriş sunucuda 409 ile reddedilir. Bağlantıyı kapatmadan geçmiş günleri düzeltebilirsin.
- **Sınırlar:** iPhone kilitliyken Sağlık verisi okunamaz ve kısayol 0 gönderebilir; sunucu 0'ı yok sayar ve dolu değeri korur. Anahtar sunucuda yalnızca özet (hash) olarak saklanır; kaybedersen yenisini üret. Yanlış anahtar denemeleri sınırlanır. Yakılan kalori verisi kullanıcının `health` kaydında durur, yedeğe ve veritabanı yedeğine dahildir (JSON kullanıcı yedeğine dahil değildir).

### Apple Sağlık ile uyku (iPhone)
Kalori ile **aynı kısayol ve aynı anahtar** kullanılır; yeni bir bağlantı gerekmez. Bugün ekranında Su kartının üstünde **😴 Uyku** kartı görünür: toplam uyku, uykuya dalış → uyanış saati, yatağa giriş, yatakta kalma süresi, verimlilik, evre çizelgesi ve Derin / Çekirdek / REM / Uyanık süreleri (yüzdeleriyle). Sağlık bağlı değilken kartta **🍎 Sağlık'a bağla** düğmesi, bağlanınca onun yerine **🔄 Sağlık'tan çek** düğmesi çıkar.
- **Kurulum:** Kalori kısayoluna (*Ayarlar → Sağlık → Uyku kurulumu*) şunlar eklenir: Sağlık Örneklerini Bul (Tür: Uyku, son 2 gün, limit kapalı) → Her Öğe İçin Tekrarla → içinde Metin `Değer | Başlangıç (ISO 8601) | Bitiş (ISO 8601)` + Değişkene Ekle → Metni Birleştir (Yeni Satırlar) → URL İçeriklerini Al gövdesine `sleep` alanı. İstenirse Kısayollar → Otomasyon → Uyku → *Uyandığımda* ile her sabah kendiliğinden çalışır.
- **İstek:** `POST /api/health-sync`, gövde `{"kcal": 300, "date": "2026-10-06", "sleep": "Core|2026-10-05T23:10:00+03:00|2026-10-05T23:40:00+03:00
Deep|..."}`. `kcal` ve `sleep` ikisi de isteğe bağlıdır ama en az biri gerekir; yalnızca `kcal` gönderen eski kısayollar aynen çalışır. `sleep` satır satır metin ya da `[{stage,start,end}]` dizisi olabilir; ayırıcı `|`, `;` veya sekme; zaman ISO 8601 (`+03:00` / `Z`), ofsetsiz (sunucu saat dilimi, `AI_TZ`), `GG.AA.YYYY SS:DD` ya da epoch olabilir. Evre adları İngilizce ya da Türkçe (Core/Çekirdek, Deep/Derin, REM, Awake/Uyanık, In Bed/Yatakta, Asleep/Uyku) veya HealthKit kodu 0–5 olabilir; tanınmayan ad atlanır ve yanıtta `sleep.unknown` ile bildirilir.
- **Hesap:** Aynı dakikada birden çok kaynak (iPhone "Yatakta/Uyku" + Watch evreleri) varsa evre önceliği Derin > REM > Çekirdek > Uyanık > evresiz uyku > yatakta; böylece çift sayım olmaz. Aralarında 90 dakikadan uzun boşluk olan parçalar ayrı oturum sayılır; gün **uyanılan gündür** (Apple Sağlık gibi). Aynı güne düşen en uzun oturum geceyi, diğerleri gündüz uykusunu (`nap`) oluşturur; 15 dakikadan kısa oturumlar sayılmaz. Uyanış = son uyku dakikasıdır; sonrasında yatakta kalınan süre uykuya katılmaz.
- **Koruma:** Veri penceresinin kenarında kesilmiş (eksik) ya da alakasız kısa bir paket, daha önce kaydedilmiş dolu geceyi küçültmez; aynı gecenin güncel/uzamış hâli eskinin yerine geçer. Son 120 gece saklanır; uyanış günü son 7 gün – yarın aralığında olmayan geceler yazılmaz.
- **Saklama:** Kullanıcının `sleep` kaydında (`health` kaydından ayrı) durur; veritabanı yedeğine dahildir. `GET /api/sleep` oturumlu kullanıcıya geceleri ve son eşitleme bilgisini (okunan parça, atlanan satır, tanınmayan evre) verir; Ayarlar → Sağlık → Durum satırı bunu gösterir.
- **Sınırlar:** Derin/Çekirdek/REM ayrımı yalnızca Apple Watch (ya da uyku evresi yazan bir cihaz) ile gelir; yalnızca iPhone varsa toplam süre ve yatış–uyanış saati görünür. Kısayol arayüzü iOS sürümüne göre farklı adlar kullanabilir; iPhone'daki kısayol adımları cihazda ayrıca denenmelidir.

## 6) Yönetici paneli
**Kim yönetici?** Siteye ilk kayıt olan hesap otomatik yönetici olur (davet kodu olarak `INVITE_CODE` ile). Bu yüzden siteyi yayınladıktan hemen sonra ilk hesabı sen aç. Yönetici olunca *Ayarlar → Yönetim* sekmesi görünür.

**Panelde neler var**
- **Kullanıcılar:** herkesin son girişi, son kaydı, bugünkü/haftalık yapay zekâ kullanımı ve veri boyutu. Bir kullanıcıya dokununca:
  - **Günlük:** o kişinin istediğin günkü yemekleri, kalori/makroları, vitamin ve mineralleri, suyu, takviyeleri ve kilosu (varsayılan olarak dün açılır; ‹ › ile ya da tarih seçerek gezersin, "Son günler" listesi de var). Kullanıcının Apple Sağlık/elle girdiği **yakılan kalori** ve **net kalori** (yenen − yakılan) de gösterilir. Hedefe uyum, kullanıcının hedefi için kaydedilen aktivite hesabına göre gösterilir.
  - **Yönet:** kişiye özel günlük yapay zekâ limiti (boş = varsayılan, 0 = kapalı), hesabı askıya alma, yönetici yapma, **geçici şifre üretme**, verilerini silme, hesabı silme.
- **Davet:** etiketli, kullanım sayısı ve süre sınırlı davet kodları üret; iptal et, geri aç, sil. (`INVITE_CODE` ana kodu her zaman geçerlidir.)
- **Sistem:** kayıt modu (davetli / kapalı / herkese açık), kişi başı ve toplam günlük yapay zekâ limiti, en fazla kullanıcı sayısı; anahtarların tanımlı olup olmadığı, model zinciri, önbellek ve veritabanı boyutu. Bu ayarlar ortam değişkenlerini geçersiz kılar, yeniden başlatma gerekmez.
- **Kayıt:** yöneticilerin yaptığı tüm işlemler (kim, kime, ne zaman).

**Güvenlik kuralları**
- Mevcut şifreyi **göremezsin**; yalnızca geçici şifre üretirsin. Kullanıcı ilk girişte kendi şifresini belirlemek zorundadır, o zamana kadar uygulamaya erişemez.
- Şifre sıfırlama, veri silme, hesap silme, yönetici yetkisini değiştirme ve kaydı herkese açma işlemleri **yönetici şifreni yeniden ister**.
- Son yönetici silinemez, yetkisi alınamaz; kimse kendini panelden askıya alamaz ya da silemez.

**Kullanıcılara bilgilendirme:** Kayıt formunda onay kutusu yoktur, kayıt direkt olur; ama formun altında kısa bir not yer alır: "Bu sunucunun yöneticisi, uygulamanın bakımı için kayıtlı verilerini (yemek, kilo, takviye) görebilir." Bu not kaldırılmadı, çünkü insanların verilerinin başkasına açık olduğunu bilmeleri gerekir. Kullanıcının Ayarlar → Veri sekmesinde de aynı bilgi yazar.

**Erişim kaydı görünürlüğü:** *Yönetim → Sistem* içindeki "Kullanıcılar, verilerine baktığımı görsün" ayarı **varsayılan olarak kapalıdır**: yöneticinin bir kişinin günlüğüne bakması o kişiye gösterilmez (yalnızca sen *Yönetim → Kayıt* sekmesinde görürsün). Şifre sıfırlama, veri silme, hesap ayarı değişikliği gibi **hesabı doğrudan etkileyen işlemler ise her zaman** kullanıcıya görünür; çünkü şifresi birden değişen biri bunun nedenini bilmelidir.

**Yönetim paneli kimlere görünür?** Yalnızca yönetici hesaplarına. Diğer üyelerde *Yönetim* sekmesi hiç görünmez ve yönetici API'leri sunucuda da 403 verir (testle doğrulandı).

## 7) Güncelleme ve yedek
- **Güncelleme:** kodu GitHub'a gönder → Coolify'da *Redeploy* (ya da otomatik deploy aç). Veriler volume'da kalır.
- **Güncelleme verileri silmez:** kod hiçbir tabloyu baştan oluşturmaz; şema değişiklikleri yalnızca "yoksa ekle" biçimindedir. Silinen tek şey süresi dolmuş oturumlar ve eski önbellekler. Kullanıcı verisi yalnızca kullanıcı ya da yönetici kendisi silerse silinir.
- **Volume koruması:** `/data` kalıcı bir volume değilse (yani güncelleme verileri götürecekse) sunucu, veritabanı yokken **başlamayı reddeder** ve günlüğe `DURDURULDU: ... kalıcı bir volume değil` yazar. Veritabanı varsa açılır ama günlükte `UYARI` verir. Bilerek geçici kullanacaksan `ALLOW_EPHEMERAL_DATA=true`. (Yalnızca Docker/Linux'ta çalışır.)
- **Güncelleme anı yedeği:** sunucu her açılışta, şema değişikliğinden **önce**, `/data/backups/start-*.db` olarak tutarlı bir kopya alır (son 5 tane, `BACKUP_KEEP_START`). Böylece hatalı bir güncelleme geri alınabilir. Günlük doğrulanmış yedek ve sunucu diskine kopyalama aşağıdaki "Veri kaybı" satırında anlatılanlardır. Bu yedekler aynı volume'dadır; volume'un kendisinin silinmesine karşı korumaz.
- **Yönetici panelinden indirme:** *Ayarlar → Yönetim → Sistem → Veritabanı yedeği* tüm veritabanının anlık kopyasını `.db` dosyası olarak indirir. Dosya tüm kullanıcıların verilerini ve şifre özetlerini içerir; bu yüzden yalnızca yönetici indirebilir, yönetici şifresi yeniden istenir ve işlem *Yönetim → Kayıt* sekmesine yazılır. Volume silinse bile elinde kalması için bunu ara sıra indirip güvenli bir yere koy.
- **Yedekten dönmek:** uygulamayı durdur, `/data/backups/` içindeki dosyayı `/data/spor.db` olarak kopyala (eski `spor.db-wal` ve `spor.db-shm` dosyalarını sil), uygulamayı başlat.
- **Kullanıcı yedeği:** her kullanıcı *Ayarlar → Veri → Yedeği indir* ile kendi verisini JSON olarak alabilir.

## 7b) Kesintisizlik: bir şey bozulduğunda ne olur
| Arıza | Ne olur |
|---|---|
| Bir yapay zekâ modeli kapanır / kotası dolar / yanıt vermez | Zincirdeki sıradaki modele geçilir. Bozuk model 1 dk–6 saat arası **geçici dışlanır** (devre kesici), her istekte zaman kaybettirmez. Fotoğrafsız bekleme en fazla 35 sn. Durum panelinde "Yapay zekâ sırası" görünür. |
| Gemini tamamen düşer | OpenRouter / Groq / Cerebras / Mistral / NVIDIA yedekleri (anahtarları tanımlıysa). Anahtar eklemek için ilgili `*_API_KEY` ve `AI_CHAIN`. |
| **Tüm yapay zekâ servisleri** düşer | Uygulama yazdığını **yerel besin tablosundan** (USDA SR Legacy kopyası, 7793 besin, internetsiz) yaklaşık hesaplar. Tabloda olmayan yemeği (menemen, lahmacun…) **uydurmaz**, "bulunamadı" der. |
| USDA / Open Food Facts çöker | Yerel tablo ve 30 günlük önbellek devreye girer. |
| Uygulama takılır / sağlıksız olur | `ops/spor-watchdog.sh` (cron, dakikada bir) yalnızca bu konteyneri yeniden başlatır. Konteyner yoksa ya da dışarıdan erişilemiyorsa kaydeder (Coolify/Traefik'e dokunmaz). |
| Veri kaybı | Veritabanı günde bir **doğrulanmış** (bütünlük denetimli) yedeklenir, son 14 yedek konteynerde; `ops/spor-backup-sync.sh` (cron, 04:15) bunları sunucu diskine (`~/spor-backups`, son 30) kopyalar. Yönetici panelinde "Şimdi yedekle". |

**Geri yükleme:** uygulamayı durdur, yedeği `/data/spor.db` olarak koy (`spor.db-wal` ve `spor.db-shm` dosyalarını sil), uygulamayı başlat.
**Sınırlar:** yedekler aynı sunucuda durur; sunucu/disk tümden giderse kaybolur. Gerçek felaket koruması için `~/spor-backups` klasörünü düzenli olarak başka bir yere (bilgisayarın, bulut depolama) kopyala. Tek sunucu olduğu için sunucunun kendisi çökerse hizmet durur.

## 8) Sorun giderme
| Belirti | Çözüm |
|---|---|
| "Kayıt şu an kapalı" | `INVITE_CODE` tanımlı değil ya da yönetici panelinde kayıt modu "Kapalı"; ekle/aç |
| "Yapay zekâ bu sunucuda ayarlanmamış" | `GEMINI_API_KEY` boş ya da yanlış; Coolify günlüklerinde `[ai]` satırlarına bak |
| "Yapay zekâ servisi şu an yanıt vermiyor" | Kota dolmuş ya da model adı yanlış; `--list` ile adı doğrula, zincire yedek model ekle |
| Bir arkadaş şifresini ve kurtarma kodunu kaybetti | Panelden *Yönet → Geçici şifre üret*; ilk girişte yeni şifre belirler |
| Giriş yapınca hemen atıyor | HTTPS/alan adı sorunu; siteyi `https://` ile açtığından emin ol |
| Hesaplamada "📚 USDA" satırı hiç çıkmıyor | Önce ürünün ve hazırlama şeklinin yerel kaynakta bulunduğunu kontrol et. Dış USDA araması için `USDA_API_KEY` gerekir. |
| Barkod "bulunamadı" diyor | Ürün Open Food Facts'te yok; besin etiketinin fotoğrafını ekleyerek hesaplat |
| Güncelleme sonrası veriler gitmiş | `/data` için kalıcı depolama (volume) eklenmemiş; önce `/data/backups/` içine bak |
| Günlükte "DURDURULDU: ... kalıcı bir volume değil" | Coolify → Persistent Storage'a `/data` volume'u ekle, yeniden deploy et |
| Ana ekrana ekle çıkmıyor | HTTPS gerekir; sertifika alınmamış olabilir |

## Telefon uyumluluğu
Arayüz telefon öncelikli tasarlandı ve gerçek bir Chromium'da telefon boyutlarında (320, 360, 390 ve 430 px genişlik) 21 ekranın hepsi ölçüldü: yatay kaydırma yok, taşan öğe yok, alt menünün altında kalan içerik yok. Yazı alanları 16 px (iPhone'da dokununca ekran yakınlaşmaz), dokunma alanları en az 44 px, çentik/alt çubuk boşlukları ve klavye açılınca alt menünün gizlenmesi ayarlı. Bilgisayarda da çalışır (içerik ortalanmış dar bir sütunda görünür).
Gerçek bir iPhone/Android cihazda denemedim; ilk kullanımda bir yerde sorun görürsen ekran görüntüsüyle bildir.

## Bilinen sınırlar
- USDA ve Open Food Facts'in gerçek sunucularını geliştirme ortamımda deneyemedim (ağ erişimi yok); eşleme ve dönüşümler USDA/Open Food Facts yanıt biçimine göre yazılıp sahte sunucularla test edildi. İlk kullanımda birkaç yiyecekle kontrol et.
- Gemini model adları (`gemini-3-flash-preview` vb.) Google tarafından değiştirilebilir; ilk kurulumda `test_models.py --list` ile doğrula.
- Çevrimdışıyken kayıt girebilirsin (internet gelince eşitlenir) ama yapay zekâ hesaplaması internet ister.
- Docker derlemesini ve gerçek Gemini çağrısını geliştirme ortamımda deneyemedim; sunucu ve arayüz sahte Gemini sunucusuyla uçtan uca test edildi.

## Sürüm notları
Uygulamada **Ayarlar → Sürümler** sekmesi `public/changelog-data.js` dosyasından okur. Her güncellemede dosyanın sonuna yeni sürümü (v0.N) ekle: tarih-saat (Türkiye saati), yeni özellikler/düzeltmeler ve commit'ler. `node test/changelog.test.mjs` hash ve saatleri git geçmişiyle karşılaştırır.

## Bildirim sunucusu (Web Push)
Ayarlar → Tercihler → Hatırlatmalar → **Bildirim sunucusunu aç** ile telefon/bilgisayar bildirim için kaydolur. Sunucu her dakika hatırlatma kurallarına (sabah kontrolü, takviye, tartılma günü, antrenman, su) bakar ve **uygulama kapalıyken de**, yalnızca henüz yapılmamış işler için, belirlenen saatten sonraki 20 dakika içinde bildirim gönderir. Yük uçtan uca şifrelidir (RFC 8291) ve VAPID ile imzalıdır (RFC 8292); ek paket gerekmez.

- **https şart:** Tarayıcılar anlık bildirimi yalnızca https adresinde (ya da localhost) açar. Coolify'da alan adına SSL ver.
- **iPhone:** iOS 16.4+ ve uygulama **ana ekrana eklenmiş** olmalı (Safari → Paylaş → Ana Ekrana Ekle), ayarı oradan aç.
- **Anahtarlar:** VAPID anahtar çifti ilk açılışta üretilir ve veritabanında (`settings`) saklanır; `/data` volume'unda kalır. Veritabanı silinirse kullanıcılar bildirimi yeniden açmalıdır.
- **Ortam değişkenleri (hepsi isteğe bağlı):** `VAPID_SUBJECT` (örn. `mailto:sen@alanadin.com`; Apple geçerli bir mailto/https ister, varsayılan `PUBLIC_URL` ya da bir mailto), `PUBLIC_URL` (https adresin), `PUSH_DISABLED=true` (bildirimleri kapatır), `PUSH_TICK_MS` (kontrol aralığı, varsayılan 60000).
- **Güvenlik:** Sunucu yalnızca bilinen tarayıcı push servislerine (FCM, Mozilla, Apple, Windows) istek atar; kullanıcının verdiği başka bir adrese (örn. iç ağ) göndermez. Kullanıcı başına en çok 5 cihaz tutulur; çıkış yapınca ve hesap silinince abonelikler silinir. Geçersiz abonelikler (404/410) otomatik temizlenir.
- **Dinlenme zamanlayıcısı ve alarm:** Bugün ekranında 60 sn / 90 sn / 2 dk / 3 dk düğmeleri ve kendi süre kutusu ("75", "1:30", "2 dk"). Bildirim sunucusu açıksa süre dolunca sunucu telefona bildirim gönderir; **alarm modu** (Tercihler'den kapatılır) bildirimi kalıcı yapar ve durdurulana kadar `PUSH_REST_REPEAT_MS` (varsayılan 20 sn) arayla en çok 7 kez tekrarlar (Durdur düğmesi, bildirime dokunma, kaydırma ya da uygulamayı açma zinciri keser). Zamanlayıcılar sunucu bellekte tutulur (en çok 15 dk); sunucu yeniden başlarsa o anki sayaç bildirimsiz kalır. Uygulama ekranda açıkken bildirim gösterilmez, ses ve titreşim yeterlidir. Web uygulaması telefonun yerel alarmı gibi kesintisiz çalamaz.
- **Sorun giderme:** "Deneme bildirimi gönder" düğmesi sunucudan cihaza tam yolu sınar ve push servisinin cevabını (adı, HTTP kodu, açıklaması) ekranda gösterir; aynı bilgi sunucu günlüğünde `[bildirim] gönderilemedi` satırıdır. Gelmiyorsa tarayıcı/telefon ayarlarından bu site için bildirim iznini ve pil tasarrufunu kontrol et.

## Ürün kataloğu (milyonlarca ürün + restoran menüleri)
Bugün ekranındaki **🔎 Ürün ara**, `DATA_DIR/catalog.db` dosyasını arar (SQLite FTS5, Türkçe karakterlerden bağımsız). Katalog repoda **yoktur**; sunucuda kurulur ve yenilenir. Dosya yoksa uygulama eskisi gibi çalışır (barkod + yazıyla hesaplama).

**Kurulum** (Coolify → uygulama → *Terminal*, internet gerekir):
```
node tools/build-catalog.mjs            # Türkiye'de satılan ürünler (varsayılan) + /data/menus içindeki restoran CSV'leri
node tools/build-catalog.mjs --all      # dünyadaki tüm ürünler (milyonlarca)
node tools/build-catalog.mjs --countries turkey,germany,united-kingdom
node tools/build-catalog.mjs --menus /data/menus --no-off    # yalnızca restoran menüleri
```
- **Gerçek veri (ölçüm):** Open Food Facts'te Türkiye etiketli ürünlerin çoğunda besin değeri girilmemiş: 7.867 üründen yalnızca ~1.200'ü kullanılabilir (4.999'unda kalori yok, 1.637'sinin adı yok). Türkiye'de satılan uluslararası markalar (Coca-Cola, Nutella, Oreo, Pringles…) için **`--all`** önerilir; aramada Türkiye'de satılan ürünler her zaman öne alınır.
- **Boyut/süre:** Open Food Facts CSV'si ≈ 1 GB indirme. Ölçümümüz: 600 bin ürün ≈ 9 sn ve 105 MB (gerçek dosyada sütun sayısı çok olduğundan birkaç dakika sürer; `--all` için `/data` volume'unda birkaç GB boş yer bırak). Yenilemek için komutu tekrar çalıştır (örn. ayda bir); sunucu yeni dosyayı yeniden başlamadan kullanır.
- **Neler alınır:** Kalorisi olan ve en çok bir makrosu (protein/karbonhidrat/yağ) eksik, akla uygun (makrolar 100 g'ı aşmayan) ürünler; eksik değer boş kalır, uydurulmaz. `--strict` ile dört değerin hepsi şart olur. Şekeri karbonhidrattan fazla olan satırlarda yalnızca şeker alanı atılır. Araç sonunda kaç ürünün etiketli olduğunu, kaçının alındığını ve neden elendiğini yazar.
- **Restoran menüleri:** Açık bir restoran veri kümesi yoktur; zincirlerin **kendi yayımladığı** besin değeri tablolarını CSV'ye aktarırsın. `tools/menu-sablonu.csv` şablonunu `/data/menus/` içine (her restoran ayrı dosya olabilir) kopyalayıp doldur, sonra `node tools/build-catalog.mjs --no-off` (ya da yukarıdakilerden biri). Değerler porsiyon başınadır; tahmin yazma. Kalorisi makrolarla ±%35'ten fazla uyuşmayan satırlar atlanır ve araç kaç satırın atlandığını yazar.
- **Lisans:** Open Food Facts verisi ODbL lisanslıdır (topluluk verisi; kaynak olarak belirtilir, değerler etiketle karşılaştırılmalıdır). Türetilmiş veritabanını başkalarına dağıtırsan aynı lisansla paylaşmalısın; yalnızca kendi sunucunda kullanmak serbesttir.

## Programı değiştir (gün takası)
Bugün ekranındaki **🔁 Programı değiştir** kartı, başka günün antrenmanını yaptığında iki günün programını **o hafta için** takas eder (`S.plan.over`: tarih → hangi haftanın gününün programı geçerli). Ayarlar → Program'daki haftalık program değişmez; takas pazartesi–pazar haftasıyla sınırlıdır ve "Eski düzene döndür" ile silinir. Girilmiş setler korunur. Sunucu tarafı antrenman hatırlatması haftanın gününe göre çalışmaya devam eder (takas hatırlatma gününü kaydırmaz).

