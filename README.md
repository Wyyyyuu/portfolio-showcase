# 撕纸与贴纸 · 交互作品集

**简体中文** · [English](README.en.md)

移动鼠标，首页肖像的视线会跟着指针走。向下滚动，纸张沿着边缘揭开，露出下一段内容。到了作品板，点开任意一张贴纸就能看大图。

这个作品集使用 Next.js、TypeScript、Three.js 和 GSAP 构建，支持中英文切换、键盘操作和减少动态效果模式。

![中文版首页，撕纸肖像上方拼贴着话筒、相机和游戏机](docs/preview-zh.png)

## 本地运行

准备好 Node.js 24 和 npm。下载或克隆仓库后，在项目根目录运行以下命令。预览所需的纹理包已随仓库提供。

```bash
npm ci
npm run dev
```

打开[本地首页](http://localhost:3000/)，点击右上角的语言按钮切换到中文。浏览器会记住你的选择。

- [作品板](http://localhost:3000/#projects)支持鼠标和键盘操作。将指针移到贴纸上，或按 `Tab` 键选中贴纸，即可预览图片。点击贴纸可固定预览，按 `Esc` 键关闭。
- [减少动态效果模式](http://localhost:3000/?motion=reduce)会跳过入场动画，方便直接浏览各个区块。

## 换成自己的内容

| 修改内容 | 配置位置 |
| --- | --- |
| 展示名、网站简介、首屏贴纸 | [站点设置](content/site.ts) |
| 个人简介、经历区块 | [双语简介](content/profile.ts) · [经历列表](content/experience.ts) |
| 菜单、页脚导航、联系方式 | [导航设置](content/navigation.ts) · [联系面板](content/contact.ts) |
| 作品编号、预览图片、占位文案 | [作品列表](content/projects.ts) |
| 贴纸位置、尺寸和旋转角度 | [作品板布局](content/project-board-layout.ts) |

联系面板使用示例数据。点击复制按钮时，浏览器会把选中的文字写入剪贴板。

### 添加一张作品贴纸

1. 在[作品列表](content/projects.ts)的 `PROJECTS` 中新增一项，填入唯一标识、展示编号和预览图路径。如果有单独的中文版图片，把路径填入 `imageZh`。
2. 在[作品板布局](content/project-board-layout.ts)的 `BOARD_LAYOUT` 中新增一张贴纸。将 `slug` 设为上一步的标识，分别设置电脑和手机上的位置与宽度。
3. 在[作品列表](content/projects.ts)的 `projectPreview` 中修改中英文标题和说明。预览弹窗和原有的作品详情页会同步更新。

### 更换肖像与贴图

- 修改[首屏资源配置](motion/hero-assets.ts)后，运行 `npm run pack:hero` 重新打包。更换肖像时，请一并检查[眼神贴图](public/images/gaze/)、表情图、菜单和页脚贴纸，以及浏览器图标 `app/icon.png` 和 `app/favicon.ico`。
- 修改[撕纸源纹理](assets/paper/)后，运行 `npm run pack:paper`。两处转场会按需加载同一个[纹理包](public/textures/section-paper-v1.bin)。
- 如需重新生成二维码占位图，安装 Python 和 Pillow 后运行 `python scripts/generate-demo-art.py`。

## 项目结构

| 模块 | 主要职责 |
| --- | --- |
| [页面与路由](app/) | 页面入口、网页元数据、旧地址跳转和静态页面生成 |
| [站点内容](content/) | 站点设置、双语文案、导航和作品数据 |
| [共享组件](components/site/) | 语言切换、联系弹窗和导航 |
| [首页组件](components/homepage/) | 首页布局、作品板、撕纸转场和页脚 |
| [首屏场景](components/hero/) | 肖像与道具渲染、着色器、纹理加载和二维画布回退方案 |
| [子页组件](components/subpages/) | 作品详情页和隐私说明页 |
| [动效与测试](motion/) | 计算动画进度、逐帧状态和交互响应，并验证这些计算 |
| [撕纸源纹理](assets/paper/) | 生成转场纹理包所需的原始数据 |
| [静态资源](public/) | 浏览器可直接访问的图片、图标和纹理包 |
| [工具脚本](scripts/) | 打包资源、检查公开版内容 |

想了解撕纸效果的实现，可以先看[转场组件](components/homepage/PaperSectionTransition.tsx)如何根据滚动位置计算纸张揭开的进度，再看[渲染器](components/homepage/SectionPaperRenderer.tsx)如何结合预先计算的弯曲、光照和纸纹数据绘制每一帧。

## 检查与构建

```bash
npm run check:public
npm run typecheck
npm run test:motion
npm run build
npm start
```

前三条命令依次检查公开版内容、代码类型和动效计算。最后两条命令构建并启动生产版本。

公开版检查会核对占位字段、常见联系方式、本机路径、作品配置及首屏纹理包。图片里的文字、肖像、第三方素材授权和提交历史仍需单独核对。

## 许可与致谢

© 2026 Ewan Wang。原创代码采用 [MIT 许可证](LICENSE)。分发代码或其中的重要部分时，请保留版权声明和许可文本。

肖像、作品贴纸、品牌标识、预览截图和其他视觉素材的权利由各自权利人保留。搭建个人网站时，请换用自己有权使用的素材。

撕纸效果参考了 [Trevor Noah 官网](https://www.trevornoah.com/)和 [OFF+BRAND 的项目案例](https://www.itsoffbrand.com/our-work/trevor-noah)。[转场着色器](motion/baked-paper-shaders.ts)改编自参考站的部署代码，[源纹理](assets/paper/)和[生成的纹理包](public/textures/section-paper-v1.bin)使用了参考站的素材。第三方素材的再分发许可尚未核实，复用前请向权利人确认授权。各软件依赖遵循各自的许可条款。
