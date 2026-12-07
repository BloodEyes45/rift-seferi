# Rift Seferi

173 şampiyonun her biriyle en az bir galibiyet almak için kişisel meydan okuma takip sitesi.

- Çark, sıradaki oynanacak şampiyonu seçer.
- Kazanılan şampiyon mühürlenir ve havuzdan çıkar; kaybedilen şampiyon havuza döner.
- İlerleme tarayıcıda (localStorage) saklanır; JSON yedek alınabilir/geri yüklenebilir.

## Çalıştırma

Statik site; herhangi bir HTTP sunucusu ile kök dizinden servis edilebilir:

```bash
npx serve .
# veya
python -m http.server 8080
```

Build adımı yoktur.

## Lisans

Hayran projesi. Şampiyon görselleri Riot Games'e aittir; site Riot ile bağlantılı değildir.