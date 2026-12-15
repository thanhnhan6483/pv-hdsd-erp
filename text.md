# PROMPT XÂY DỰNG HỆ THỐNG HƯỚNG DẪN SỬ DỤNG PHẦN MỀM (HDSD)

## I. VAI TRÒ

Bạn là Senior Full-stack Developer, Solution Architect và UI/UX Designer, có kinh nghiệm xây dựng các hệ thống quản lý tài liệu, Knowledge Base, Documentation Portal và ứng dụng Web triển khai trên Vercel.

Hãy trực tiếp phân tích, thiết kế, lập trình và hoàn thiện một hệ thống có tên:

**HDSD – HỆ THỐNG HƯỚNG DẪN SỬ DỤNG PHẦN MỀM**

Không chỉ đưa ra giải pháp hoặc ví dụ minh họa. Phải trực tiếp tạo các thư mục, file mã nguồn, cài đặt thư viện cần thiết, xây dựng các chức năng và kiểm tra ứng dụng chạy thực tế.

## II. MỤC TIÊU DỰ ÁN

Xây dựng một hệ thống hướng dẫn sử dụng phần mềm tập trung, phục vụ nhiều khách hàng khác nhau.

Mỗi khách hàng có:
- Một khu vực hướng dẫn sử dụng riêng.
- Một menu điều hướng riêng.
- Các phân hệ nghiệp vụ riêng.
- Các bài viết hướng dẫn riêng.
- Hình ảnh minh họa, tài liệu và liên kết riêng.

Ví dụ:

Công ty Minh Đức:
- Mục lục
- Phân hệ Mua hàng
  - Tạo đơn hàng
  - Tạo hóa đơn
- Phân hệ Sản xuất
  - Danh sách lệnh sản xuất
  - Lập lệnh theo Lô
  - Lập lệnh theo Lô Nguyên liệu
  - Nhập thời gian sản xuất theo ngày
  - Báo cáo lệnh sản xuất
- Tồn kho
  - Đề nghị xuất kho BTP
  - Đề nghị xuất TN, Tặng KH
- Phân hệ Bán hàng
  - Tạo đơn hàng
  - Tạo hóa đơn
- Khác

Công ty Tân Liên Kiều:
- Mục lục
- Phân hệ Mua hàng
- Phân hệ Bán hàng

Lưu ý: Menu của từng công ty phải được cấu hình độc lập, không dùng chung danh sách menu cố định.

## III. KIẾN TRÚC VÀ CÔNG NGHỆ

Sử dụng các công nghệ:

1. Next.js (App Router).
2. TypeScript.
3. Tailwind CSS.
4. shadcn/ui.
5. Lucide Icons.
6. Tiptap Editor để soạn thảo nội dung.
7. JSON làm nguồn lưu trữ dữ liệu.
8. GitHub để quản lý mã nguồn.
9. Vercel để triển khai website.

Yêu cầu:
- Tương thích triển khai trên Vercel.
- Responsive trên máy tính, máy tính bảng và điện thoại.
- Code rõ ràng, chia component hợp lý.
- Có cấu trúc thư mục dễ mở rộng.
- Không sử dụng cơ sở dữ liệu SQL trong giai đoạn đầu.
- Không yêu cầu người dùng cuối đăng nhập.

## IV. THIẾT KẾ GIAO DIỆN NGƯỜI DÙNG

### 1. Bố cục tổng thể

Thiết kế giao diện theo mô hình Documentation Portal.

Chia giao diện thành 2 khu vực chính:

**KHU VỰC BÊN TRÁI – MENU ĐIỀU HƯỚNG**

- Chiều rộng khoảng 280px.
- Có logo và tên hệ thống HDSD.
- Hiển thị tên công ty đang truy cập.
- Hiển thị menu dạng cây (Tree Menu).
- Có thể mở rộng và thu gọn các nhóm menu.
- Các bài viết nằm bên dưới từng phân hệ.
- Menu đang chọn phải được đánh dấu nổi bật.
- Có chức năng tìm kiếm bài viết.
- Có nút thu gọn menu để tăng diện tích hiển thị nội dung.

**KHU VỰC BÊN PHẢI – NỘI DUNG**

- Hiển thị nội dung bài viết đang được chọn.
- Có tiêu đề bài viết.
- Có nội dung định dạng phong phú.
- Hiển thị hình ảnh minh họa.
- Hiển thị video hoặc liên kết ngoài nếu có.
- Hỗ trợ các bảng biểu.
- Hỗ trợ danh sách đánh số, gạch đầu dòng.
- Có thể điều hướng đến các bài viết liên quan.
- Có đường dẫn Breadcrumb thể hiện vị trí bài viết trong menu.

### 2. Trang mục lục

Khi người dùng truy cập vào đường dẫn công ty, hiển thị trang mục lục.

Nội dung gồm:
- Tên công ty.
- Tiêu đề: HƯỚNG DẪN SỬ DỤNG PHẦN MỀM.
- Giới thiệu ngắn về tài liệu hướng dẫn.
- Danh sách các phân hệ.
- Các nhóm nghiệp vụ nổi bật.
- Có thể nhấn vào từng phân hệ để xem nội dung.

### 3. Giao diện bài viết

Thiết kế theo phong cách Microsoft Learn / Microsoft Documentation.

Ưu tiên:
- Nền trắng.
- Chữ dễ đọc.
- Giao diện chuyên nghiệp.
- Không sử dụng màu sắc quá sặc sỡ.
- Không dùng hiệu ứng hoạt hình.
- Không thiết kế theo kiểu Blog hoặc Website tin tức.

Bảng màu:
- Trắng: #FFFFFF.
- Xanh chính: #1565C0.
- Chữ: #333333.
- Viền: #D6DCE5.
- Xanh phụ: #1976D2.
- Xanh thành công: #2E7D32.

## V. QUẢN TRỊ HỆ THỐNG

Xây dựng một khu vực quản trị nội dung riêng, truy cập thông qua đường dẫn:

/admin

Giai đoạn đầu chưa cần đăng nhập và phân quyền quản trị.

### 1. Quản lý công ty

Cho phép:
- Thêm công ty.
- Sửa thông tin công ty.
- Xóa công ty.
- Đặt tên công ty.
- Khai báo mã công ty (slug).
- Mô tả công ty.
- Bật/tắt trạng thái hiển thị.

Ví dụ:
- Công ty Minh Đức: minh-duc.
- Công ty Tân Liên Kiều: tan-lien-kieu.

### 2. Quản lý menu

Cho phép quản trị menu riêng cho từng công ty.

Các chức năng:
- Thêm nhóm menu.
- Sửa nhóm menu.
- Xóa nhóm menu.
- Thêm bài viết vào menu.
- Sắp xếp thứ tự hiển thị.
- Kéo thả để thay đổi thứ tự.
- Ẩn/hiện menu.
- Tạo menu cha và menu con nếu cần.

Ví dụ:

Công ty Minh Đức
- Mục lục
- Phân hệ Mua hàng
  - Tạo đơn hàng
  - Tạo hóa đơn
- Phân hệ Sản xuất
  - Danh sách lệnh sản xuất
  - Lập lệnh theo Lô

Công ty Tân Liên Kiều
- Mục lục
- Phân hệ Mua hàng
- Phân hệ Bán hàng

Mỗi công ty có cấu trúc menu hoàn toàn độc lập.

### 3. Quản lý bài viết

Đây là chức năng quan trọng nhất của hệ thống.

Xây dựng trang quản trị bài viết với các chức năng:

- Tạo bài viết mới.
- Chỉnh sửa bài viết.
- Xóa bài viết.
- Sao chép bài viết.
- Xem trước bài viết.
- Lưu bản nháp.
- Xuất bản bài viết.
- Ẩn bài viết.
- Chọn công ty.
- Chọn nhóm menu chứa bài viết.
- Nhập tiêu đề bài viết.
- Nhập mô tả ngắn.
- Khai báo thứ tự hiển thị.

### 4. Trình soạn thảo nội dung

Sử dụng Tiptap Rich Text Editor.

Thiết kế thanh công cụ tương tự Microsoft Word.

Các chức năng cần có:

**Định dạng chữ**
- Chọn kiểu chữ.
- Tăng/giảm cỡ chữ.
- In đậm.
- In nghiêng.
- Gạch chân.
- Gạch ngang.
- Đổi màu chữ.
- Tô màu nền chữ.
- Căn trái, giữa, phải, đều.
- Tạo tiêu đề H1, H2, H3.

**Chèn nội dung**
- Chèn hình ảnh.
- Chèn liên kết.
- Chèn video nếu hỗ trợ.
- Chèn bảng.
- Thêm/xóa dòng và cột bảng.
- Danh sách đánh số.
- Danh sách gạch đầu dòng.
- Trích dẫn.
- Khối ghi chú.
- Đường phân cách.

**Quản lý hình ảnh**
- Upload ảnh từ máy tính.
- Hiển thị ảnh ngay trong nội dung.
- Thay đổi kích thước ảnh.
- Căn trái, giữa, phải.
- Có chú thích ảnh.
- Có thể chèn nhiều ảnh trong một bài viết.

Yêu cầu: Nội dung phải được lưu dưới dạng JSON có cấu trúc, bảo toàn định dạng và có thể hiển thị chính xác khi người dùng mở bài viết.

Không chỉ lưu nội dung dưới dạng văn bản thuần.

## VI. QUẢN LÝ FILE VÀ DỮ LIỆU JSON

Tổ chức dữ liệu theo hướng dễ quản lý và mở rộng.

Đề xuất cấu trúc thư mục:

/data
  companies.json
  /companies
    /minh-duc
      menu.json
      articles.json
    /tan-lien-kieu
      menu.json
      articles.json

/public
  /uploads
    /minh-duc
      /tao-don-hang
        image-01.png
        image-02.png
      /tao-hoa-don
        image-01.png
    /tan-lien-kieu
      /tao-don-hang
        image-01.png

Mỗi bài viết có một thư mục chứa hình ảnh riêng.

Quy tắc:
- Không đặt tất cả hình ảnh vào cùng một thư mục.
- Không đặt tên hình ảnh trùng lặp gây nhầm lẫn.
- Đường dẫn hình ảnh phải được lưu trong dữ liệu bài viết.
- Khi xóa bài viết, cần có cơ chế kiểm tra hình ảnh liên quan.
- Có thể di chuyển và sao chép bài viết mà không làm mất hình ảnh.

### Cấu trúc dữ liệu bài viết tham khảo

{
  "id": "tao-don-hang",
  "companyId": "minh-duc",
  "menuId": "mua-hang",
  "title": "Tạo đơn hàng",
  "slug": "tao-don-hang",
  "description": "Hướng dẫn tạo đơn hàng mua hàng",
  "status": "published",
  "order": 1,
  "content": {},
  "images": [],
  "createdAt": "",
  "updatedAt": ""
}

Có thể điều chỉnh cấu trúc JSON để phù hợp với Tiptap và các chức năng thực tế.

### QUAN TRỌNG – CƠ CHẾ LƯU DỮ LIỆU

Vercel triển khai ứng dụng theo mô hình serverless, không được giả định rằng ứng dụng có thể ghi trực tiếp vào các file JSON hoặc thư mục public trên máy chủ khi người dùng thao tác.

Trong giai đoạn đầu:
- Cho phép soạn thảo và lưu bản nháp trên trình duyệt.
- Có chức năng xuất dữ liệu JSON.
- Có chức năng xuất file hình ảnh theo cấu trúc thư mục bài viết.
- Có hướng dẫn đưa các file đã xuất vào dự án và commit/push lên GitHub để cập nhật website.
- Có chức năng nhập lại dữ liệu JSON khi cần chỉnh sửa tiếp.
- Không sử dụng localStorage làm nguồn dữ liệu chính thức duy nhất.

Thiết kế kiến trúc để giai đoạn sau có thể thay cơ chế xuất/nhập bằng GitHub API hoặc Backend API mà không phải viết lại toàn bộ hệ thống.

Không đưa GitHub Token hoặc bất kỳ thông tin bí mật nào vào mã JavaScript phía trình duyệt.

## VII. ĐƯỜNG DẪN TRUY CẬP VÀ PHÂN TÁCH KHÁCH HÀNG

Thiết kế định tuyến như sau:

Trang chủ:
/ 

Công ty Minh Đức:
/c/minh-duc

Bài viết Minh Đức:
/c/minh-duc/mua-hang/tao-don-hang

Công ty Tân Liên Kiều:
/c/tan-lien-kieu

Bài viết Tân Liên Kiều:
/c/tan-lien-kieu/ban-hang/tao-don-hang

Yêu cầu:

1. Khi khách hàng truy cập đường dẫn /c/minh-duc, hệ thống chỉ tải dữ liệu của Công ty Minh Đức.
2. Menu chỉ hiển thị các phân hệ của Minh Đức.
3. Không hiển thị menu hoặc bài viết của Tân Liên Kiều.
4. Khi truy cập đường dẫn không tồn tại, hiển thị trang 404 phù hợp.
5. Không cho phép truy cập bài viết thuộc công ty khác thông qua việc thay đổi slug.
6. Tự động xác định công ty từ URL.
7. Các trang bài viết phải giữ nguyên giao diện và menu của công ty tương ứng.

Lưu ý về bảo mật: Giai đoạn này chưa có đăng nhập và xác thực. Việc tách dữ liệu theo URL chỉ là phân tách giao diện, không phải cơ chế bảo mật dữ liệu tuyệt đối. Không được tuyên bố dữ liệu đã được bảo vệ khỏi người biết đường dẫn file JSON hoặc URL tài nguyên công khai. Kiến trúc phải sẵn sàng bổ sung xác thực và phân quyền theo công ty sau này.

## VIII. TÍNH NĂNG BỔ SUNG

Ưu tiên triển khai:

1. Tìm kiếm bài viết trong phạm vi công ty đang truy cập.
2. Điều hướng bài viết trước/sau.
3. Danh sách bài viết liên quan.
4. In bài viết.
5. Tạo liên kết chia sẻ bài viết.
6. Hiển thị ngày cập nhật.
7. Tự động tạo mục lục nội dung từ các tiêu đề H2, H3 trong bài viết.
8. Hỗ trợ hiển thị tốt trên điện thoại.
9. Có nút quay về trang mục lục.
10. Có trang xem trước nội dung trước khi xuất bản.

## IX. CẤU TRÚC KHU VỰC QUẢN TRỊ

Thiết kế giao diện quản trị độc lập với giao diện khách hàng.

Menu quản trị:

- Dashboard
- Quản lý công ty
- Quản lý menu
- Quản lý bài viết
- Quản lý hình ảnh
- Nhập/Xuất dữ liệu
- Cài đặt

Dashboard hiển thị:
- Tổng số công ty.
- Tổng số phân hệ.
- Tổng số bài viết.
- Số bài viết đã xuất bản.
- Số bài viết bản nháp.

Giao diện quản trị cần đơn giản, dễ sử dụng, phù hợp với người không có kiến thức lập trình.

## X. DỮ LIỆU DEMO BAN ĐẦU

Tạo sẵn dữ liệu mẫu:

Công ty Minh Đức:
- Mục lục
- Mua hàng
  - Tạo đơn hàng
  - Tạo hóa đơn
- Sản xuất
  - Danh sách lệnh sản xuất
  - Lập lệnh theo Lô
  - Lập lệnh theo Lô Nguyên liệu
  - Nhập thời gian sản xuất theo ngày
  - Báo cáo lệnh sản xuất
- Tồn kho
  - Đề nghị xuất kho BTP
  - Đề nghị xuất TN, Tặng KH
- Bán hàng
  - Tạo đơn hàng
  - Tạo hóa đơn
- Khác

Công ty Tân Liên Kiều:
- Mục lục
- Mua hàng
- Bán hàng

Tạo nội dung mẫu cho một số bài viết, gồm:
- Mục đích nghiệp vụ.
- Điều kiện thực hiện.
- Các bước thực hiện.
- Hình ảnh minh họa mẫu.
- Kết quả đạt được.

Các bài còn lại có thể để trạng thái bản nháp.

## XI. YÊU CẦU CHẤT LƯỢNG VÀ KIỂM THỬ

Sau khi xây dựng phải kiểm tra:

1. Chạy được ứng dụng trên môi trường local.
2. Không có lỗi TypeScript.
3. Không có lỗi build Next.js.
4. Kiểm tra responsive.
5. Kiểm tra tạo công ty.
6. Kiểm tra tạo menu.
7. Kiểm tra tạo bài viết.
8. Kiểm tra soạn thảo văn bản và chèn hình ảnh.
9. Kiểm tra xuất/nhập JSON.
10. Kiểm tra đường dẫn của từng công ty.
11. Kiểm tra dữ liệu công ty này không xuất hiện trong giao diện công ty khác.
12. Kiểm tra các liên kết và hình ảnh sau khi triển khai.

## XII. ĐỊNH HƯỚNG PHÁT TRIỂN SAU NÀY

Thiết kế kiến trúc có khả năng mở rộng:

Giai đoạn 1:
- Chưa đăng nhập.
- Chưa phân quyền.
- Quản lý nhiều công ty.
- Dữ liệu JSON.
- Lưu dữ liệu thông qua xuất/nhập và GitHub.

Giai đoạn 2:
- Đăng nhập quản trị.
- Phân quyền quản trị viên.
- Phân quyền theo nhóm công ty.
- Người dùng Công ty Minh Đức chỉ được truy cập tài liệu Minh Đức.
- Người dùng Công ty Tân Liên Kiều chỉ được truy cập tài liệu Tân Liên Kiều.

Giai đoạn 3:
- Cơ sở dữ liệu tập trung.
- Quản lý phiên bản bài viết.
- Lịch sử chỉnh sửa.
- Quy trình duyệt và xuất bản.
- Thống kê lượt xem.
- Quản lý tài liệu đính kèm.

## XIII. YÊU CẦU THỰC HIỆN

Hãy triển khai theo trình tự:

Bước 1: Phân tích yêu cầu và thiết kế kiến trúc dự án.

Bước 2: Tạo cấu trúc thư mục và cài đặt thư viện.

Bước 3: Xây dựng giao diện người dùng và menu điều hướng.

Bước 4: Xây dựng chức năng quản lý công ty và menu.

Bước 5: Xây dựng trình soạn thảo bài viết bằng Tiptap.

Bước 6: Xây dựng chức năng quản lý hình ảnh.

Bước 7: Xây dựng cơ chế đọc, nhập và xuất dữ liệu JSON.

Bước 8: Xây dựng hệ thống định tuyến và phân tách nội dung theo công ty.

Bước 9: Tạo dữ liệu demo.

Bước 10: Chạy thử, kiểm tra lỗi, tối ưu và hoàn thiện.

Không dừng lại ở việc tạo giao diện tĩnh. Các nút, biểu mẫu và chức năng phải hoạt động thực tế.

Nếu có vấn đề về kiến trúc hoặc công nghệ, hãy chủ động lựa chọn giải pháp phù hợp nhất nhưng phải đảm bảo các yêu cầu cốt lõi của dự án.

**KẾT QUẢ CUỐI CÙNG: Một hệ thống HDSD đa khách hàng, có giao diện chuyên nghiệp, quản lý nội dung như một website tài liệu chuyên nghiệp, có thể triển khai trên GitHub và Vercel, dễ dàng bổ sung công ty và bài viết mà không cần sửa code.** 

+ Thought: 314ms
I'll analyze the current state of the project before creating a plan.
$ Get-ChildItem -LiteralPath "F:\pv-hdsd" -Force -ErrorAction SilentlyContinue | Select-Object Mode,Length,Name | Format-Table -AutoSize
(no output)
$ Test-Path -LiteralPath "F:\pv-hdsd\package.json"; Write-Output "---node---"; node --version; Write-Output "---npm---"; npm --version; Write-Output "---git---"; git --version; Write-Output "---pnpm---"; pnpm --version 2>$null
False
---node---
v20.19.2
---npm---
11.11.0
---git---
git version 2.53.0.windows.1
---pnpm---
10.33.0
+ Thought: 324ms
$ Write-Output "Exists: $(Test-Path -LiteralPath 'F:\pv-hdsd')"; $items = Get-ChildItem -LiteralPath "F:\pv-hdsd" -Force -ErrorAction SilentlyContinue; if ($items) { $items | Format-Table -AutoSize } else { Write-Output "EMPTY DIRECTORY" }; Write-Output "---cwd---"; Get-Location
Exists: True
EMPTY DIRECTORY
---cwd---

Path      
----      
F:\pv-hdsd
+ Thought: 1m 0s
Phân tích hiện trạng
F:\pv-hdsd là thư mục rỗng — dự án greenfield. Môi trường sẵn có: Node v20.19.2, npm 11.11.0, pnpm 10.33.0, git 2.53. Không có ràng buộc cũ, có thể dựng chuẩn từ đầu.
Dưới đây là kế hoạch xây dựng đầy đủ. Cuối kế hoạch có vài điểm cần bạn chốt trước khi tôi triển khai.
1. Kiến trúc tổng thể
Stack: Next.js 15 (App Router) + TypeScript + Tailwind CSS + shadcn/ui + Lucide + Tiptap.
Nguyên tắc cốt lõi (Vercel-serverless-safe):
- Trang public  /c/[company]/...: đọc dữ liệu từ /data/*.json phía server, tạo static (SSG) bằng generateStaticParams + dynamicParams=false. Việc đọc file bằng fs xảy ra lúc build → an toàn trên Vercel. Cập nhật nội dung = commit JSON mới + redeploy.
- Trang admin /admin: chạy hoàn toàn phía client trên một Workspace cục bộ lưu trong IndexedDB (Dexie) — không giả định server ghi được file. Admin CRUD thật (thêm/sửa/xóa/kéo thả) trên workspace, rồi Xuất/Nhập ra file để đưa vào repo. Không dùng localStorage làm nguồn chính.
- Lớp trừu tượng dữ liệu (DataRepository interface) để sau này thay LocalWorkspaceRepository bằng GitHubApiRepository/BackendRepository mà không viết lại UI.
2. Cấu trúc thư mục dự kiến
F:\pv-hdsd\
  package.json  tsconfig.json  next.config.ts  components.json
  postcss.config.mjs  eslint.config.mjs  .gitignore  README.md
  /data
    companies.json
    companies/minh-duc/{menu.json, articles.json}
    companies/tan-lien-kieu/{menu.json, articles.json}
  /public/uploads/minh-duc/tao-don-hang/image-01.png ...
  /src
    app/
      layout.tsx page.tsx globals.css not-found.tsx
      c/[company]/layout.tsx            # shell + sidebar (SSG)
      c/[company]/page.tsx              # trang Mục lục
      c/[company]/[...segments]/page.tsx# bài viết (menu path + article slug)
      c/[company]/not-found.tsx
      admin/layout.tsx page.tsx(dashboard)
      admin/{companies,menus,articles,articles/[id],images,import-export,settings}/...
    components/
      ui/...                            # shadcn
      doc/{doc-shell,sidebar-tree,breadcrumb,article-content,toc,prev-next,search,share-print}.tsx
      editor/{tiptap-editor,toolbar,image-node,callout-node,...}.tsx
      admin/...
    lib/
      data/{types,schemas,server}.ts    # zod + đọc JSON server
      workspace/{db,repository,seed}.ts # Dexie + DataRepository impl
      editor/{extensions,render,toc}.ts # extension dùng chung + render HTML
      {utils,slugify,images,export-zip}.ts
    hooks/...
3. Mô hình dữ liệu (điều chỉnh cho Tiptap)
- companies.json: { companies: [{ id, slug, name, description, logo, status, order, createdAt, updatedAt }] }
- menu.json: cây items[] với node type: "toc" | "group" | "article"; group có slug + children (hỗ trợ menu con); article có articleId; mỗi node có hidden, order.
- articles.json: { articles: [{ id, companyId, menuId, title, slug, description, status: draft|published|hidden, order, content: <ProseMirror JSON>, images: string[], createdAt, updatedAt }] }
- URL bài viết = /c/[company]/<groupSlugs...>/<articleSlug> (catch-all [...segments] để hỗ trợ menu lồng nhau). Ví dụ: /c/minh-duc/mua-hang/tao-don-hang.
- Ảnh: content lưu đường dẫn cuối cùng /uploads/<company>/<article>/image-01.png. Admin hiển thị qua object URL từ blob trong IndexedDB; public resolve trực tiếp từ /public. Khi export ZIP, ghi blob đúng cấu trúc thư mục → content không phải sửa.
4. Giao diện public (giống Microsoft Learn)
- Sidebar 280px: logo + "HDSD", tên công ty, cây menu collapsible, ô tìm kiếm (client, trong phạm vi công ty), nút thu gọn.
- Nội dung: tiêu đề, breadcrumb, article HTML (render từ ProseMirror JSON bằng generateHTML server-side), TOC H2/H3 tự sinh (gắn id vào heading), ảnh/bảng/video, bài trước–sau, bài liên quan, ngày cập nhật, nút In / Chia sẻ / Về mục lục.
- Bảng màu đúng spec (#FFFFFF/#1565C0/#333/#D6DCE5/#1976D2/#2E7D32), không animation, responsive mobile/tablet/desktop.
- Trang chủ /: danh sách công ty (chỉ status published).
- dynamicParams=false + validate article thuộc đúng company/menu → chặn truy cập chéo công ty; 404 đúng chỗ.
5. Admin
Sidebar riêng: Dashboard (đếm công ty/phân hệ/bài viết/published/draft) · Công ty · Menu (dnd-kit kéo thả) · Bài viết (list + editor + duplicate/preview/draft/publish/hidden) · Hình ảnh (kiểm tra ảnh đang dùng) · Nhập/Xuất · Cài đặt.
Tiptap editor (toolbar kiểu Word): font family/size (extension tùy biến), bold/italic/underline/strike, màu chữ + highlight, căn lề, H1–H3; chèn ảnh (custom Image node: resize + align + caption), link, video (YouTube), bảng (thêm/xóa dòng-cột, merge), bullet/numbered list, blockquote, callout node, horizontal rule.
Nhập/Xuất: JSON data-only (để chỉnh tiếp) và ZIP đầy đủ (/data + /public/uploads) bằng JSZip, kèm hướng dẫn commit/push. Import lại cả hai.
6. Trình tự triển khai (map Bước 1–10)
 1. Khởi tạo Next.js + TS + Tailwind + shadcn + Lucide; cài Tiptap, dnd-kit, dexie, zustand, zod, jszip, react-hook-form.
 2. Dựng design system/màu, layout public + route /c/[company]/... với dữ liệu demo đọc từ /data.
 3. Sidebar tree, mục lục, trang bài viết + render content + TOC + prev/next + search + print/share + 404.
 4. Tạo /data demo (Minh Đức đầy đủ, Tân Liên Kiều rút gọn) + ảnh placeholder + vài bài đủ nội dung (mục đích/điều kiện/các bước/kết quả), còn lại draft.
 5. Lớp workspace Dexie + DataRepository + seed từ demo.
 6. Admin shell + Dashboard + CRUD Công ty + Menu (dnd).
 7. Trình soạn thảo Tiptap + custom Image/Callout/font extensions + upload ảnh vào workspace.
 8. Quản lý bài viết (list/editor/duplicate/preview/trạng thái) + quản lý hình ảnh (dò ảnh đang dùng).
 9. Import/Export JSON + ZIP, hướng dẫn cập nhật, viết README kiến trúc/mở rộng (GitHub API giai đoạn 2).
10. Kiểm thử: tsc --noEmit, npm run lint, npm run build, chạy dev thử route công ty/bài viết/404/tách dữ liệu/responsive/editor/xuất-nhập.
Ghi chú bảo mật: phase 1 tách dữ liệu theo URL chỉ là phân tách giao diện, không phải bảo vệ dữ liệu; kiến trúc sẵn sàng gắn auth/SSO theo công ty ở phase 2.
Trước khi tôi bắt tay dựng, cần bạn chốt vài điểm kỹ thuật:
# Questions
Admin nên lưu dữ liệu thế nào ở giai đoạn 1 (Vercel không cho ghi file runtime)?
(no answer)
Dùng package manager nào để khởi tạo và cài đặt?
pnpm (Khuyến nghị)
Xử lý ảnh minh họa cho dữ liệu demo thế nào (không có screenshot thật của phần mềm khách)?
Sinh ảnh placeholder PNG (Khuyến nghị)
Dùng phiên bản CSS/Tailwind nào?
Ổn định: Tailwind v3 + shadcn kinh điển
Thực hiện
▣  Build · Big Pickle