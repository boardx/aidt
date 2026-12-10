# AIDT 零停机发布流程规范（强制执行）

每次发布新版本 `vX.Y.Z` 时，**macOS 与 Windows 安装包均上传至阿里云 OSS（高速国内直连），且严禁在全部 4 个 OSS 下载链接确认返回 HTTP 200 之前更新 `latest.json` 或 `workspacex.cn` 官网**，避免官网出现几十分钟的 404 断链窗口。

## 必须严格遵守的发布顺序

1. **构建并上传 macOS 安装包（不更新 `latest.json`）**
   - 运行 `bash macos/build-dmg.sh` 生成签名版 `AIDT-X.Y.Z-arm64.dmg` 与 `.sha256`。
   - 上传 `.dmg` 与 `.sha256` 到阿里云 OSS 杭州（`-e oss-cn-hangzhou.aliyuncs.com`）。
   - **此时不要覆盖 `oss://cn-boardx/aidt/latest.json`**。

2. **推送代码、打 Tag 并创建 GitHub Release（触发 Windows CI）**
   - `git pull --no-rebase --no-edit origin main` → `git tag -f vX.Y.Z` → `git push origin main --tags`
   - `gh release create vX.Y.Z ...`（自动触发 `.github/workflows/build-windows.yml` 构建并上传 `AIDT-Setup-X.Y.Z-x64.exe` 与 `.sha256`）。

3. **转存 Windows 安装包至阿里云 OSS 并执行强制门禁校验**
   - 等待 `build-windows.yml` 运行完成；
   - 通过 `gh release download vX.Y.Z -p "AIDT-Setup-X.Y.Z-x64.exe*"` 拉取成品并上传至阿里云 OSS 杭州（`oss://cn-boardx/aidt/`）；
   - 逐一执行 `curl -fsIL` 验证以下 4 个阿里云 OSS 下载链接均返回 **HTTP 200**：
     - `https://cn-boardx.oss-cn-hangzhou.aliyuncs.com/aidt/AIDT-X.Y.Z-arm64.dmg`
     - `https://cn-boardx.oss-cn-hangzhou.aliyuncs.com/aidt/AIDT-X.Y.Z-arm64.dmg.sha256`
     - `https://cn-boardx.oss-cn-hangzhou.aliyuncs.com/aidt/AIDT-Setup-X.Y.Z-x64.exe`
     - `https://cn-boardx.oss-cn-hangzhou.aliyuncs.com/aidt/AIDT-Setup-X.Y.Z-x64.exe.sha256`

4. **全链路确认可下载后，最后切换官网与客户端更新源**
   - 上传新版 `oss://cn-boardx/aidt/latest.json`（macOS 与 Windows 的 `url` 均指向阿里云 OSS）；
   - 更新 WorkspaceX 官网（`/zh/aidt/` 与 `/aidt/`）下载链接指向阿里云 OSS 并部署至阿里云 ESA 生产环境。
