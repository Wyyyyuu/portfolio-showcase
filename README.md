# Portfolio Showcase

A bilingual portfolio built with Next.js, TypeScript, Three.js and GSAP. Move the pointer to guide the portrait’s gaze, scroll to peel back the paper, and open stickers on the project board.

一个支持中英文切换的交互作品集。首屏肖像会跟随指针转动视线，滚动时纸张逐渐揭开，作品以可展开的贴纸呈现在木板上。

![作品集首页，带眼神跟随的肖像和话筒、相机、游戏机拼贴](docs/preview.png)

## 本地运行

使用 Node.js 24 和 npm。克隆或下载仓库后，在项目根目录运行以下命令。仓库已包含预览所需的纹理包。

```bash
npm ci
npm run dev
```

打开 [localhost:3000](http://localhost:3000/)。点击右上角的语言按钮切换中英文，浏览器会记住选择。也可以直接打开 [作品板](http://localhost:3000/#projects) 或 [减少动态效果模式](http://localhost:3000/?motion=reduce)。

在作品板上，悬停或用 Tab 聚焦贴纸可预览图片，点击可固定预览，按 Esc 关闭。联系面板和作品说明使用示例数据。

## 项目结构

| 目录 | 职责 |
| --- | --- |
| [app/](app/) | 页面入口、元数据、旧地址跳转和静态路由生成 |
| [content/](content/) | 公开的站点信息、示例文案、导航和作品图片配置 |
| [components/site/](components/site/) | 语言切换、联系弹窗和共享导航 |
| [components/homepage/](components/homepage/) | 首页编排、作品板、纸张转场和页脚 |
| [components/hero/](components/hero/) | 首屏场景、着色器、纹理加载和 Canvas 2D 降级渲染 |
| [components/subpages/](components/subpages/) | 作品详情和隐私页等子页组件 |
| [motion/](motion/) | 动效计算、帧采样和对应的单元测试 |
| [assets/paper/](assets/paper/) | 用于生成转场资源的源纹理 |
| [public/](public/) | 浏览器可直接访问的静态文件 |
| [scripts/](scripts/) | 资源打包和演示内容检查 |

## 换成自己的内容

在 [site.ts](content/site.ts) 修改展示名、站点描述和首屏贴纸，在 [profile.ts](content/profile.ts)、[experience.ts](content/experience.ts) 与 [contact.ts](content/contact.ts) 编辑示例数据。联系面板展示占位文字，复制按钮只写入剪贴板。

新增作品时，先在 [projects.ts](content/projects.ts) 的 `PROJECTS` 中定义唯一的键和预览图，再用同一个键向 [project-board-layout.ts](content/project-board-layout.ts) 的 `BOARD_LAYOUT` 添加贴纸。预览弹窗和已有的详情地址共用 `projectPreview`，改一处即可同步中英文展示。

### 资源与动效

[转场组件](components/homepage/PaperSectionTransition.tsx) 根据滚动位置计算撕开进度。[渲染器](components/homepage/SectionPaperRenderer.tsx) 使用预先生成的弯曲、光照和纸纹数据绘制画面。

- 更换 [首屏纹理](motion/hero-assets.ts) 后，运行 `npm run pack:hero`。更换肖像时还要检查 [眼神贴图](public/images/gaze/)、表情图、菜单和页脚贴纸，以及 `app/icon.png` 与 `app/favicon.ico`。
- 修改 [撕纸源纹理](assets/paper/) 后，运行 `npm run pack:paper`。两处转场共享按需加载的 [二进制纹理包](public/textures/section-paper-v1.bin)。
- 如需重建二维码占位图，可安装 Python 和 Pillow 并运行 `python scripts/generate-demo-art.py`。

## 验证与生产构建

```bash
npm run check:public
npm run typecheck
npm run test:motion
npm run build
npm start
```

`check:public` 用于核对本演示的占位字段、常见联系方式和本机路径、作品配置及首屏纹理包。检查结果不覆盖图片中的文字、肖像、第三方许可和提交历史。

## License & credits

Copyright © 2026 Ewan Wang. Original code is licensed under the [MIT License](LICENSE). Photographs, artwork, branding, third-party code and assets are excluded from that grant.

本项目的原创代码采用 [MIT 许可证](LICENSE)。使用或分发代码时请保留版权声明和许可文本。肖像、作品贴纸、品牌标识、预览截图和其他视觉素材单独保留权利。制作个人站点时请换用自己有权使用的素材。

撕纸转场参考 [Trevor Noah 官网](https://www.trevornoah.com/) 和 [OFF+BRAND 的项目案例](https://www.itsoffbrand.com/our-work/trevor-noah)。[转场着色器](motion/baked-paper-shaders.ts) 改编自参考站的部署代码，[源纹理](assets/paper/) 和 [生成的纹理包](public/textures/section-paper-v1.bin) 使用参考站的素材。这些第三方内容的再分发许可尚未核实，使用前请向权利人确认授权。各软件依赖遵循其各自的许可条款。
