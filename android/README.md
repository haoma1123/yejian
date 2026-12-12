# 页间 Android

`build/yejian.apk` 是签名安装包。安装后从「打开文件」选择原文件，再从「最近阅读」继续。AI 服务设置在「Aa」菜单和 AI 助读面板中。服务地址接受以 HTTPS 开头的 OpenAI 兼容 API 基地址或完整的 `/chat/completions` 路径。

系统要求 Android 8.0 或更高版本以及新版 Android System WebView。文件上限 60 MiB。无文字层的 PDF 可以按原页阅读。EPUB 和 MOBI 使用正文重排，DOCX 保留正文、标题和基本列表。

## 构建

使用 PowerShell 7、JDK 17、Node.js 20 或更新版本、Android SDK Platform 35 和 Build Tools 35.0.0。从仓库根目录运行以下命令。先在当前环境设置 `YEJIAN_SIGNING_PASSWORD`。更新安装包时继续使用首次签名的密钥。

```powershell
./android/build.ps1 -JavaHome 'C:/tools/jdk-17' `
  -Platform 'C:/Android/Sdk/platforms/android-35' `
  -BuildTools 'C:/Android/Sdk/build-tools/35.0.0' `
  -Keystore 'C:/keys/yejian.p12'
```

构建会打包 `demo/` 中共用的阅读界面，并把 APK 专用文件叠加到同一资源目录。签名验证通过后，安装包输出到 `android/build/yejian.apk`。
