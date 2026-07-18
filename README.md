# Module Booking / Reservasi

Module Express + Sequelize (MySQL) berisi CRUD untuk **Room**, **Customer**, **Booking**,
serta 1 route transaksi kompleks untuk proses **checkout** booking.

## Struktur

```
booking-module/
├── config/database.js         # koneksi Sequelize
├── models/                    # Room, Customer, Booking, Payment + relasi
├── controllers/                # logika CRUD & endpoint transaksi
├── routes/                     # definisi endpoint
├── services/bookingTransactionService.js  # inti transaksi kompleks
├── middlewares/errorHandler.js
├── app.js
└── package.json
```

## Instalasi

```bash
npm install
cp .env.example .env   # sesuaikan kredensial database MySQL
npm run dev
```

## Endpoint CRUD

| Resource | Method | Endpoint |
|---|---|---|
| Room | POST/GET/GET/PUT/DELETE | `/api/rooms`, `/api/rooms/:id` |
| Customer | POST/GET/GET/PUT/DELETE | `/api/customers`, `/api/customers/:id` |
| Booking | GET/GET/PUT/DELETE | `/api/bookings`, `/api/bookings/:id` |

## Route Transaksi Kompleks

### `POST /api/bookings/checkout`

Satu request ini menjalankan beberapa operasi database sekaligus **dalam satu DB transaction**:

1. Mengunci baris `Room` (`SELECT ... FOR UPDATE`) agar tidak ada proses lain yang bisa memesan kamar yang sama secara bersamaan (mencegah *race condition* / *double booking*).
2. Mengecek bentrok tanggal terhadap booking lain yang masih aktif di room yang sama.
3. Menghitung total harga (jumlah malam x harga per malam).
4. Membuat record `Booking` (status `pending`).
5. Membuat record `Payment` terkait.
6. Jika pembayaran berhasil → update status booking menjadi `confirmed`.
7. Jika ada error di langkah manapun (room tidak tersedia, pembayaran gagal, dll) → **seluruh perubahan di-rollback otomatis**, sehingga tidak pernah ada booking "menggantung" tanpa payment yang jelas.

Contoh request:

```json
POST /api/bookings/checkout
{
  "customer_id": 1,
  "room_id": 3,
  "check_in_date": "2026-08-01",
  "check_out_date": "2026-08-03",
  "payment_method": "credit_card"
}
```

Contoh response sukses:

```json
{
  "message": "Booking berhasil dikonfirmasi dan pembayaran berhasil diproses",
  "data": {
    "booking": { "id": 10, "status": "confirmed", "total_price": "600000.00", ... },
    "payment": { "id": 7, "status": "paid", "amount": "600000.00", ... }
  }
}
```

### `POST /api/bookings/:id/cancel`

Route transaksi tambahan (lebih ringkas) untuk membatalkan booking: mengubah status `Booking`
menjadi `cancelled` dan status `Payment` terkait menjadi `failed` dalam satu transaction yang sama.

## Catatan Desain

- Ketersediaan kamar **tidak** disimpan sebagai flag statis di tabel `Room`, melainkan dihitung
  dinamis dari tabel `Booking` berdasarkan rentang tanggal — supaya satu kamar bisa dipesan oleh
  banyak customer berbeda selama tanggalnya tidak bentrok.
- `lock: t.LOCK.UPDATE` pada Sequelize akan menghasilkan `SELECT ... FOR UPDATE` di MySQL,
  yang mengunci baris terkait sampai transaction selesai (commit/rollback) — inti dari
  penanganan transaksi kompleks yang aman dari kondisi balapan (race condition).
