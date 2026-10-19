// Contoh konfigurasi rahasia firmware ESP32 Load Shifting A-02.
// 1. Salin file ini menjadi "rahasia.h" (Arduino: di folder sketch; PlatformIO: di folder include/).
// 2. Isi nilai yang kosong dengan data yang dikirim Aisya lewat chat pribadi.
// rahasia.h otomatis tidak ikut ke GitHub (.gitignore). JANGAN isi password di file contoh ini.
#pragma once

// --- Wi-Fi ---
#define WIFI_SSID ""
#define WIFI_PASSWORD ""

// --- MQTT EMQX (SPEC bagian 5) ---
#define MQTT_HOST "m77ed2b6.ala.asia-southeast1.emqxsl.com"
#define MQTT_PORT 8883
#define MQTT_USERNAME "esp32-a02"
#define MQTT_PASSWORD ""
#define MQTT_PREFIX "lsh/a02-demo"

// --- Firebase Realtime Database, akun perangkat ---
#define FB_API_KEY ""
#define FB_DATABASE_URL ""
#define FB_EMAIL "esp32-a02@rumah.local"
#define FB_PASSWORD ""
