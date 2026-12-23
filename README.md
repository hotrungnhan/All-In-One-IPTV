# IPTV Playlist

Mở [trình tạo playlist](https://nhan-iptv.vercel.app/) hoặc [bản GitHub Pages](https://hotrungnhan.github.io/All-In-One-IPTV/), chọn cấu hình rồi sao chép URL vào ứng dụng IPTV.

- **HTTP** dùng các kênh từ danh sách HTTP của [kho gốc](https://github.com/khanh71/All-In-One-IPTV/blob/main/http-iptv.m3u).
- **UDP** hiển thị nhà mạng FPT, Viettel và VNPT/MyTV. FPT dùng UDP, Viettel và VNPT dùng RTP theo [nguồn multicast](https://github.com/ntd249/ntdiptv).
- **Dùng udpxy** được bật mặc định trong chế độ UDP. Thay địa chỉ bằng URL của bạn, ví dụ `http://192.168.1.1:4022` hoặc `https://router.example/iptv`. URL M3U thay đổi ngay khi nhập.
- **Chọn nhóm kênh** cho phép bật hoặc tắt từng nhóm. Các kênh quảng cáo được bỏ qua mặc định. Chọn nhóm **Quảng cáo** để đưa chúng vào.

URL M3U trả về playlist ngay khi được yêu cầu, nên ứng dụng IPTV có thể mở trực tiếp. Với udpxy, ứng dụng kết nối đến địa chỉ udpxy đã chọn để xem; máy chủ Vercel chỉ tạo M3U. [Tài liệu udpxy](https://github.com/pcherenkov/udpxy/blob/master/chipmunk/doc/en/udpxy.1)

## Liên kết trực tiếp

| Nguồn | Playlist gốc | Qua udpxy ở 192.168.1.1:4022 |
| --- | --- | --- |
| HTTP | [http.m3u](https://nhan-iptv.vercel.app/http.m3u) | |
| FPT | [fpt.udp.m3u](https://nhan-iptv.vercel.app/fpt.udp.m3u) | [FPT udpxy](https://nhan-iptv.vercel.app/fpt.udp.m3u?proxy=http%3A%2F%2F192.168.1.1%3A4022) |
| Viettel | [viettel.udp.m3u](https://nhan-iptv.vercel.app/viettel.udp.m3u) | [Viettel udpxy](https://nhan-iptv.vercel.app/viettel.udp.m3u?proxy=http%3A%2F%2F192.168.1.1%3A4022) |
| VNPT / MyTV | [vnpt.udp.m3u](https://nhan-iptv.vercel.app/vnpt.udp.m3u) | [VNPT udpxy](https://nhan-iptv.vercel.app/vnpt.udp.m3u?proxy=http%3A%2F%2F192.168.1.1%3A4022) |

Có thể lặp tham số `group` để lấy nhiều nhóm. Ví dụ [VNPT qua udpxy chỉ lấy nhóm VTV](https://nhan-iptv.vercel.app/vnpt.udp.m3u?proxy=http%3A%2F%2F192.168.1.1%3A4022&group=VTV). Các URL GitHub Pages đã xuất bản như [192.168.1.1:4022/fpt.udp.m3u](https://hotrungnhan.github.io/All-In-One-IPTV/192.168.1.1:4022/fpt.udp.m3u) vẫn truy cập được.

## Dữ liệu và nhóm kênh

Bốn tệp M3U trong [`data/`](data/) là dữ liệu nguồn của ứng dụng. Các mục được sắp xếp theo 16 nhóm, từ `01 VTV` đến `16 Khác`, và tên nhóm được ghi trực tiếp vào thuộc tính `group-title`. Ví dụ, `group=VTV` và `group=01 VTV` cho cùng kết quả. Các bản xuất mặc định trên Vercel và GitHub Pages bỏ qua bản ghi có `tvg-tag="ads"`.

GitHub Actions đọc danh sách từ nhà mạng, áp dụng [quy tắc phân nhóm](lib/groups.js) và [logo thay thế](lib/logo-overrides.json) trước khi ghi lại các tệp M3U. Vercel đọc các tệp đã phân nhóm trên nhánh `main` và dùng bản sao đi kèm bản triển khai nếu GitHub tạm thời không truy cập được.

GitHub Actions tạo lại các tệp M3U trong kho và xuất bản GitHub Pages lúc 01:17 giờ Việt Nam mỗi ngày. Cấu hình link tĩnh nằm trong [profiles.json](profiles.json). Có thể chạy [Publish IPTV playlists](https://github.com/hotrungnhan/All-In-One-IPTV/actions/workflows/refresh.yml) để cập nhật ngay.

## Phát triển

Giao diện dùng React, Vite và Tailwind CSS. Hono phục vụ API tải playlist và danh sách nhóm.

```sh
bun install --frozen-lockfile
bun run dev
```

Vite phục vụ cả giao diện và API khi chạy cục bộ. API cục bộ đọc bốn tệp M3U trong `data/`.
