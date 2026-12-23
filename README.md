# IPTV multicast Việt Nam

Mở [IPTV Playlist trên GitHub Pages](https://hotrungnhan.github.io/All-In-One-IPTV/) để chọn nhà mạng và sao chép URL vào ứng dụng IPTV.

| Nhà mạng | Multicast trực tiếp | Qua udpxy ở 192.168.1.1:4022 | Tệp nguồn |
| --- | --- | --- | --- |
| FPT | [FPT UDP](https://hotrungnhan.github.io/All-In-One-IPTV/fpt.udp.m3u) | [FPT udpxy](https://hotrungnhan.github.io/All-In-One-IPTV/192.168.1.1%3A4022/fpt.udp.m3u) | [fptudp](https://github.com/ntd249/ntdiptv/blob/main/fptudp) |
| Viettel | [Viettel RTP](https://hotrungnhan.github.io/All-In-One-IPTV/viettel.udp.m3u) | [Viettel udpxy](https://hotrungnhan.github.io/All-In-One-IPTV/192.168.1.1%3A4022/viettel.udp.m3u) | [viettelrtp](https://github.com/ntd249/ntdiptv/blob/main/viettelrtp) |
| VNPT / MyTV | [VNPT RTP](https://hotrungnhan.github.io/All-In-One-IPTV/vnpt.udp.m3u) | [VNPT udpxy](https://hotrungnhan.github.io/All-In-One-IPTV/192.168.1.1%3A4022/vnpt.udp.m3u) | [mytvrtp](https://github.com/ntd249/ntdiptv/blob/main/mytvrtp) |

Ứng dụng tải tệp M3U từ GitHub Pages và kết nối đến udpxy trong mạng của bạn để xem. Multicast trực tiếp cần kết nối với mạng IPTV của nhà mạng tương ứng. Các tệp có cùng hậu tố `.udp.m3u`; địa chỉ luồng bên trong giữ giao thức UDP hoặc RTP của nguồn.

## Xuất bản cấu hình riêng

1. Mở [Publish IPTV playlists](https://github.com/hotrungnhan/All-In-One-IPTV/actions/workflows/refresh.yml) và chọn **Run workflow** trên nhánh `main`.
2. Đặt tên cấu hình trong ô **profile**, ví dụ `phong-khach`. Nhập địa chỉ **proxy** nếu dùng udpxy. Có thể lọc thêm bằng **group**, **tag**, **search** và **status**.
3. Khi workflow chạy xong, chọn cấu hình trên trang IPTV hoặc dán trực tiếp URL có dạng `https://hotrungnhan.github.io/All-In-One-IPTV/phong-khach/vnpt.udp.m3u`.

Các cấu hình nằm trong [profiles.json](profiles.json). Có thể dùng nhiều nhóm hoặc nhãn bằng cách sửa mảng `group` hoặc `tag` trong tệp này. Ví dụ [cấu hình VTV cho VNPT](https://hotrungnhan.github.io/All-In-One-IPTV/vtv/vnpt.udp.m3u) đã được lọc theo nhóm `VTV`.

GitHub Pages phục vụ các tệp M3U đã xuất bản. Để đổi địa chỉ udpxy hoặc bộ lọc của một URL, chạy lại workflow với cùng tên cấu hình. Công cụ dùng cổng `4022` nếu không nhập cổng. [Tài liệu GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) · [Tài liệu udpxy](https://github.com/pcherenkov/udpxy/blob/master/chipmunk/doc/en/udpxy.1)

## Cập nhật dữ liệu

[channels.json](channels.json) lưu bản ghi từ nguồn, phiên bản nguồn, logo thay thế và cờ lọc. Đặt `enabled: false` để ẩn kênh mặc định hoặc sửa `tags` để đặt nhãn riêng. Khi đồng bộ, công cụ giữ các cờ của bản ghi có cùng nhà mạng và địa chỉ luồng.

GitHub Actions đồng bộ từ `ntd249/ntdiptv` hằng ngày lúc 01:17 giờ Việt Nam, rồi xuất bản lại tất cả cấu hình. Nhấn **Run workflow** và để trống **profile** để đồng bộ ngay. Các logo dùng [logochannel](https://github.com/ntd249/logochannel) và các ảnh trên [bản fork](https://github.com/hotrungnhan/logochannel) trong thời gian chờ hợp nhất upstream.
