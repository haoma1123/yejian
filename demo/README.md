# 页间 · 前端 Demo

用浏览器打开 `index.html`，无需安装依赖或启动服务。内置《山野慢行》用于体验目录、标记和助读。窄屏下通过底部的目录、批注和顶部的 AI 助读按钮打开相应面板。

- 可导入 UTF-8 的 TXT、Markdown 和无 DRM 的 MOBI，保存最近阅读和阅读位置。MOBI 导入正文和可识别的章节标题。Markdown 按井号标题生成目录。
- 选中文字后可从五种颜色中选一种高亮，也可写笔记或查看摘要演示。批注面板可以回跳、改色或移除高亮。
- `Aa` 提供字号和五套配色，选择会保存在浏览器里。打开书籍、展开面板和切换标签时有轻量动效，遵循系统的减少动态效果设置。
- 文档内容和批注保存在当前浏览器的本地存储。AI 助读采用示例回答和本地文字匹配。内置文档模拟 EPUB 阅读布局。

封面使用 Rohit Tandon 的照片 *Morning fog over green mountains*（CC0）。[Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Morning_fog_over_green_mountains_(Unsplash).jpg)

浏览器验证流程见[项目内验证技能](../.cursor/skills/verify-yejian/SKILL.md)。

MOBI 解析使用 MIT 授权的 [Foliate JS](https://github.com/johnfactotum/foliate-js/tree/78914aef4466eb960965702401634c2cb348e9b1)。本地副本使用普通脚本加载，以支持直接打开网页，并在解析前拒绝加密内容。[许可证](vendor/foliate/LICENSE)
