# IPTV multicast Việt Nam

| Nhà mạng | Playlist gốc | Giao thức | Tệp nguồn |
| --- | --- | --- | --- |
| FPT | [fpt.udp.m3u](https://raw.githubusercontent.com/hotrungnhan/All-In-One-IPTV/main/fpt.udp.m3u) | UDP | [fptudp](https://github.com/ntd249/ntdiptv/blob/main/fptudp) |
| Viettel | [viettel.udp.m3u](https://raw.githubusercontent.com/hotrungnhan/All-In-One-IPTV/main/viettel.udp.m3u) | RTP | [viettelrtp](https://github.com/ntd249/ntdiptv/blob/main/viettelrtp) |
| VNPT / MyTV | [vnpt.udp.m3u](https://raw.githubusercontent.com/hotrungnhan/All-In-One-IPTV/main/vnpt.udp.m3u) | RTP | [mytvrtp](https://github.com/ntd249/ntdiptv/blob/main/mytvrtp) |

Các playlist cần kết nối mạng có quyền truy cập multicast của nhà mạng tương ứng. Hậu tố tệp được đặt đồng nhất để dễ chọn playlist.

## Tạo playlist udpxy

Chạy máy chủ playlist bằng Python 3.10 trở lên. Tham số dưới đây cho phép TV truy cập từ cùng mạng LAN.

```sh
python3 playlists.py serve --bind 0.0.0.0 --port 8080
```

Mở `http://IP_MAY_CHU:8080/` để chọn nhà mạng, địa chỉ udpxy và bộ lọc. Bạn có thể tải tệp M3U hoặc dán URL trực tiếp vào ứng dụng IPTV.

Ví dụ máy chạy công cụ có IP `192.168.1.10` và udpxy chạy tại `192.168.1.1:4022`.

```text
http://192.168.1.10:8080/192.168.1.1:4022/fpt.udp.m3u
http://192.168.1.10:8080/192.168.1.1:4022/viettel.udp.m3u?group=VTV
http://192.168.1.10:8080/192.168.1.1:4022/vnpt.udp.m3u?tag=tv&q=VTV1
http://192.168.1.10:8080/vnpt.udp.m3u?group=VTV
```

Có thể dùng IP, tên máy hoặc IPv6 trong ngoặc vuông cho udpxy. Công cụ mặc định dùng cổng `4022` khi bỏ qua cổng. Nếu bỏ phần địa chỉ udpxy, máy chủ trả về playlist multicast. URL luồng trong playlist trỏ trực tiếp tới udpxy, với đường dẫn `/udp/` hoặc `/rtp/` theo nguồn. Máy chủ Python chỉ tạo playlist. [Tài liệu udpxy](https://github.com/pcherenkov/udpxy/blob/master/chipmunk/doc/en/udpxy.1)

| Bộ lọc | Cách dùng |
| --- | --- |
| `group` | Tên nhóm trong playlist. Có thể lặp để chọn nhiều nhóm. |
| `tag` | Nhãn trong JSON như `tv`, `radio` hoặc `service`. Có thể lặp để chọn nhiều nhãn. |
| `q` | Tìm theo tên kênh, mã EPG hoặc nhóm. Hỗ trợ tìm không dấu. |
| `status` | `enabled` mặc định, `disabled` để xem kênh đã tắt hoặc `all` để xem tất cả. |

## Cập nhật dữ liệu

[`channels.json`](channels.json) lưu toàn bộ bản ghi từ nguồn, phiên bản nguồn đã nhập, logo thay thế và các cờ lọc. Đặt `enabled: false` để ẩn kênh mặc định, hoặc sửa `tags` để tạo bộ lọc riêng. Máy chủ đọc JSON khi nhận yêu cầu. Khi đồng bộ, công cụ giữ các cờ của những bản ghi có cùng nhà mạng và địa chỉ luồng.

```sh
python3 playlists.py refresh
```

Lệnh trên lấy một phiên bản nhất quán từ nhánh `main` của `ntd249/ntdiptv`, cập nhật JSON và tạo lại ba playlist. GitHub Actions lên lịch đồng bộ hằng ngày lúc 01:17 giờ Việt Nam và có thể chạy thủ công từ tab Actions. Logo thay thế dùng [logochannel](https://github.com/ntd249/logochannel) và các ảnh đã được xuất bản trên [bản fork](https://github.com/hotrungnhan/logochannel) trong thời gian chờ hợp nhất upstream.
