import type { Metadata } from 'next'
import Link from 'next/link'
import { CONTACT_EMAIL, LegalPage } from '@/components/LegalPage'

export const metadata: Metadata = {
  title: 'Kullanım Şartları | PODCASTYAP',
  description: 'PODCASTYAP hizmetini kullanma koşulları.',
}

export default function TermsPage() {
  return (
    <LegalPage title="Kullanım Şartları">
      <p>
        Bu şartlar, podcastyap.com adresindeki PODCASTYAP hizmetinin (&quot;Hizmet&quot;) kullanımını düzenler. Hizmet&apos;e
        Google hesabınızla giriş yaparak ya da Hizmet&apos;i kullanarak bu şartları kabul etmiş olursunuz.
      </p>

      <h2>1. Hizmet</h2>
      <p>
        PODCASTYAP; verdiğiniz metni, web sayfasını ya da belgeyi yapay zekâ yardımıyla iki sunuculu bir podcast
        senaryosuna ve sese dönüştürür. Podcast oluşturmak için Google hesabınızla giriş yapmanız gerekir.
      </p>

      <h2>2. Hesabınız</h2>
      <p>
        Hesabınız Google hesabınıza bağlıdır; oturumunuzun güvenliğinden ve hesabınızla yapılan işlemlerden siz
        sorumlusunuz. Hesabınızın izinsiz kullanıldığını düşünüyorsanız çıkış yapın ve bize bildirin.
      </p>

      <h2>3. İçeriğiniz</h2>
      <ul>
        <li>Hizmet&apos;e verdiğiniz içeriğin haklarına sahip olduğunuzu ya da kullanma izniniz olduğunu kabul edersiniz.</li>
        <li>
          Hukuka aykırı, başkalarının haklarını (telif, kişilik hakları, kişisel veriler dahil) ihlal eden, nefret
          söylemi, taciz ya da yanıltma amaçlı içerik üretmek için Hizmet&apos;i kullanamazsınız.
        </li>
        <li>Ürettiğiniz podcast senaryosu ve sesini, bu şartlara ve yasalara uygun olarak dilediğiniz gibi kullanabilirsiniz.</li>
      </ul>

      <h2>4. Yapay zekâ çıktıları</h2>
      <p>
        Senaryolar ve sesler yapay zekâ tarafından üretilir; hatalı, eksik ya da yanıltıcı bilgi içerebilir. Çıktıları
        yayımlamadan önce kontrol etmek sizin sorumluluğunuzdadır. Yapay zekâ sesleriyle gerçek kişileri taklit etmek ya
        da çıktıyı gerçek bir kişinin sözü gibi sunmak yasaktır.
      </p>

      <h2>5. Adil kullanım</h2>
      <p>
        Hizmet&apos;in herkes için çalışabilmesi için istek ve karakter sınırları uygulanır. Hizmet&apos;i otomatik
        araçlarla aşırı yüklemek, sınırları aşmaya çalışmak ya da Hizmet&apos;in altyapısına yetkisiz erişim denemek
        yasaktır. Bu şartları ihlal eden hesapların erişimini durdurabiliriz.
      </p>

      <h2>6. Hizmetin sürekliliği</h2>
      <p>
        Hizmet&apos;i &quot;olduğu gibi&quot; sunarız. Kesintisiz ya da hatasız çalışacağını garanti etmeyiz; üçüncü taraf
        servislerdeki (ör. Google) kesinti ya da kota sınırları Hizmet&apos;i geçici olarak etkileyebilir. Hizmet&apos;in
        özelliklerini değiştirebilir ya da sona erdirebiliriz.
      </p>

      <h2>7. Sorumluluğun sınırı</h2>
      <p>
        Yasaların izin verdiği ölçüde, Hizmet&apos;in kullanımından ya da yapay zekâ çıktılarına dayanılarak alınan
        kararlardan doğan dolaylı zararlardan sorumlu değiliz.
      </p>

      <h2>8. Kişisel veriler</h2>
      <p>
        Kişisel verilerinizin nasıl işlendiği <Link href="/gizlilik">Gizlilik Politikası</Link>&apos;nda açıklanmıştır.
      </p>

      <h2>9. Değişiklikler ve uygulanacak hukuk</h2>
      <p>
        Bu şartları güncelleyebiliriz; yeni metin bu sayfada yayımlandığı tarihten itibaren geçerlidir. Bu şartlar Türkiye
        Cumhuriyeti hukukuna tabidir. Sorularınız için: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
      </p>
    </LegalPage>
  )
}
