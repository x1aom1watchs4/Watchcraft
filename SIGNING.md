## Постоянная подпись RPK

1. На компьютере с Bash и OpenSSL выполните `bash tools/generate-signing.sh` один раз.
2. Сохраните резервную копию `watch/sign/private.pem` и `watch/sign/certificate.pem` в безопасном месте. Не публикуйте приватный ключ.
3. В GitHub Settings → Secrets and variables → Actions создайте repository secrets `PRIVATE_PEM` и `CERTIFICATE_PEM`, вставив полное содержимое соответствующих PEM-файлов.
4. Запустите Build Watchcraft через Run workflow. Сборка проверит соответствие ключа сертификату и срок действия. Без обоих секретов используется временная тестовая подпись.

Для локальной сборки после генерации подписи: `cd watch && npm install && npm run release` (предварительно подготовьте иконку и TTF как в CI). Используйте ту же пару для всех обновлений.
