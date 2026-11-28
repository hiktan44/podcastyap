import type { Metadata } from 'next'
import { CONTACT_EMAIL, LegalPage } from '@/components/LegalPage'

export const metadata: Metadata = {
  title: 'Gizlilik Politikası | PODCASTYAP',
  description: 'PODCASTYAP kişisel verileri nasıl işler: Google ile giriş, içerik işleme, çerezler ve KVKK kapsamındaki haklarınız.',
}

export default function PrivacyPage() {
  return (
    <LegalPage title="Gizlilik Politikası">
      <p>
        Bu metin, podcastyap.com adresindeki PODCASTYAP hizmetini (&quot;Hizmet&quot;) kullanırken kişisel verilerinizin
        nasıl işlendiğini 6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) ve ilgili mevzuat çerçevesinde açıklar.
        Veri sorumlusu PODCASTYAP&apos;tır; bize <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> adresinden
        ulaşabilirsiniz.
      </p>

      <h2>1. Hangi verileri işliyoruz?</h2>
      <ul>
        <li>
          <strong>Hesap bilgileri:</strong> adınız, e-posta adresiniz, e-postanızı doğruladığınız zaman ve hesabın
          açılış tarihi. E-postayla kayıt olduysanız şifreniz; şifrenin kendisi değil, geri çevrilemeyen bir özeti
          (scrypt) saklanır. Doğrulama ve şifre sıfırlama bağlantıları için tek kullanımlık, süreli belirteçlerin özetleri
          tutulur.
        </li>
        <li>
          <strong>Google ile giriş bilgileri:</strong> Google ile giriş yaptığınızda Google hesabınızın kimliği, adınız,
          e-posta adresiniz ve profil fotoğrafınızın adresi, Google&apos;ın bize ilettiği imzalı kimlik belirtecinden
          alınır. Google parolanızı hiçbir zaman görmeyiz.
        </li>
        <li>
          <strong>Podcast için verdiğiniz içerik:</strong> yazdığınız metin, girdiğiniz web adresi ya da yüklediğiniz
          belgeden çıkarılan metin ve bu metinden üretilen podcast senaryosu. Yüklediğiniz dosyalar tarayıcınızda okunur;
          dosyanın kendisi sunucumuza gönderilmez, yalnız çıkarılan metin gönderilir.
        </li>
        <li>
          <strong>Teknik veriler:</strong> IP adresiniz ve isteklerin zamanı. Bunlar kötüye kullanımı önlemek için
          sunucu belleğinde en fazla bir saat tutulan istek sınırlarında ve barındırma sağlayıcımızın standart erişim
          kayıtlarında yer alır.
        </li>
      </ul>

      <h2>2. Verileri ne için ve hangi hukuki sebeple işliyoruz?</h2>
      <ul>
        <li>Hesabınızı açmak, giriş yapmanızı sağlamak ve oturumunuzu sürdürmek (sözleşmenin ifası, KVKK m. 5/2-c).</li>
        <li>E-posta adresinizi doğrulamak ve şifre sıfırlama bağlantısı göndermek (sözleşmenin ifası, KVKK m. 5/2-c).</li>
        <li>İstediğiniz podcast senaryosunu ve sesini üretmek (sözleşmenin ifası, KVKK m. 5/2-c).</li>
        <li>Hizmetin güvenliğini sağlamak ve kötüye kullanımı önlemek (meşru menfaat, KVKK m. 5/2-f).</li>
      </ul>
      <p>Verilerinizi reklam, profil çıkarma ya da satış amacıyla kullanmayız.</p>

      <h2>3. Verileri nerede saklıyoruz?</h2>
      <p>
        Hesap bilgileriniz, Hostinger&apos;da barındırılan sunucumuzdaki veritabanında, hesabınız açık kaldığı sürece
        saklanır. Hesabınızın silinmesini istediğinizde bilgileriniz silinir. Oturumunuz, tarayıcınızdaki ve sunucumuz
        tarafından imzalanmış bir çerezde durur; çıkış yaptığınızda ya da en geç 7 gün sonra geçersiz olur. Podcast
        metinleri ve sesleri sunucumuzda saklanmaz; üretilen ses tarayıcınızda oluşturulur, sayfayı kapattığınızda
        silinir.
      </p>

      <h2>4. Verileri kimlerle paylaşıyoruz?</h2>
      <ul>
        <li>
          <strong>Google LLC:</strong> Google ile giriş (Google Identity Services) ve podcast metni ile sesin üretimi
          (Google Gemini API). Podcast için verdiğiniz içerik, üretim amacıyla Google&apos;a iletilir ve Google&apos;ın
          kendi koşullarına tabidir.
        </li>
        <li>
          <strong>Hostinger:</strong> Hizmetin ve veritabanının çalıştığı sunucunun barındırma sağlayıcısı.
        </li>
        <li>
          <strong>E-posta gönderimi:</strong> Doğrulama ve şifre sıfırlama e-postaları, Postaist gönderim servisi
          aracılığıyla Amazon Web Services (Amazon SES, İrlanda bölgesi) üzerinden gönderilir; bunun için e-posta
          adresiniz ve adınız iletilir.
        </li>
      </ul>
      <p>
        Google ve Amazon&apos;un sunucuları yurt dışında bulunduğundan, podcast üretimi için verdiğiniz içerik, giriş
        bilgileri ve e-posta adresiniz yurt dışına aktarılır. Hizmeti kullanarak bu aktarımın, istediğiniz üretimin yapılması için gerekli olduğunu
        kabul etmiş olursunuz. Yasal zorunluluklar dışında verilerinizi başka üçüncü kişilerle paylaşmayız.
      </p>

      <h2>5. Çerezler</h2>
      <p>
        Yalnız oturumunuzu sürdürmek için zorunlu bir çerez (<code>py_oturum</code>) kullanırız. Reklam ya da analitik
        çerezi kullanmayız. Google ile giriş düğmesi, Google&apos;ın kendi çerezlerini kullanabilir; bunlar Google&apos;ın
        gizlilik politikasına tabidir.
      </p>

      <h2>6. Haklarınız</h2>
      <p>KVKK&apos;nın 11. maddesi uyarınca şu haklara sahipsiniz:</p>
      <ul>
        <li>Kişisel verilerinizin işlenip işlenmediğini öğrenmek ve işlenmişse bilgi talep etmek,</li>
        <li>İşlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenmek,</li>
        <li>Yurt içinde ya da yurt dışında aktarıldığı üçüncü kişileri bilmek,</li>
        <li>Eksik ya da yanlış işlenmişse düzeltilmesini, şartları oluşmuşsa silinmesini ya da yok edilmesini istemek,</li>
        <li>Bu işlemlerin aktarıldığı üçüncü kişilere bildirilmesini istemek,</li>
        <li>Otomatik sistemlerle analiz sonucu aleyhinize bir sonuç çıkmasına itiraz etmek,</li>
        <li>Kanuna aykırı işleme nedeniyle zarara uğramışsanız zararın giderilmesini talep etmek.</li>
      </ul>
      <p>
        Başvurularınızı <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> adresine iletebilirsiniz; en geç 30 gün
        içinde yanıtlarız. Google hesabınızın Hizmet&apos;e verdiği erişimi dilediğiniz zaman Google Hesabı ayarlarınızdan
        kaldırabilirsiniz.
      </p>

      <h2>7. Değişiklikler</h2>
      <p>
        Bu politikayı güncellediğimizde yeni metni bu sayfada yayımlar ve en üstteki tarihi değiştiririz.
      </p>
    </LegalPage>
  )
}
