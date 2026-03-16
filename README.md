# PSD to Unity Auto Pipeline 

[English](#english-version) | [中文版](#中文版)

---

<a id="english-version"></a>
## 🇬🇧 English Version

**An automated UI/2D rendering pipeline tool bridging Photoshop and Unity, supporting both UGUI and 2D Sprite Renderer with pixel-perfect accuracy.**

### 📖 In-Depth Tutorial (Chinese)
For the complete development process, core logic, and dynamic video demos, please refer to my CSDN article:
👉 [From 0 to 1: Building an Automated PS to Unity UI/2D Pipeline](https://blog.csdn.net/xukaibo111/article/details/158928888)

### 📌 Background
In game development, UI restoration often involves massive mechanical tasks like slicing, exporting, and manual coordinate alignment. The traditional "Art Export -> Manual Assembly" workflow is time-consuming, error-prone, costly to iterate, and lacks performance regulation.
This project is a **fully automated UI rendering pipeline tool based on structured data**, designed to break down the collaboration barriers between Photoshop and Unity, achieving one-click, pixel-perfect restoration.

### 🚀 Core Features
The tool consists of two parts: a JSX data export plugin for Photoshop, and a C# automated assembly script for Unity.
* **Structured Data Extraction:** Uses ExtendScript to deeply traverse the PSD layer tree, accurately extracting coordinates, hierarchies, opacity, and other attributes, exporting them as JSON.
* **Automated Engine-Side Deserialization:** Unity reads the JSON with one click, automatically generating the node structure, converting coordinate systems, and attaching components.
* **Dual Render Pipeline Support:** * **UGUI Canvas Mode:** Automatically builds the physical infrastructure, strictly locking Anchor/Pivot to achieve 1:1 screen space restoration.
  * **2D World (Sprite Renderer) Mode:** Introduces PPU conversion and achieves physical-level occlusion synchronization via `Sorting Order`.
* **Automated Performance Regulation:** Automatically disables unnecessary `Raycast Target` on UI elements to reduce CPU raycast overhead.

### 💡 Technical Highlights
* **Overcoming Photoshop Core API Flaws:** Implements dynamic background layer detection to solve the "background layer index offset bug" caused by the ActionManager API.
* **Absolute Visual Tree Scanning (DFS):** Uses absolute path tracking and global visual Z-Order scanning to resolve data dimensionality reduction and naming conflicts caused by deep, complex nesting.
* **Render Order Reversal Processing:** Resolves the conceptual conflict between Photoshop's "Painter's Algorithm" and Unity UGUI's "Depth-First Rendering" through LINQ ascending sorting and appending rules.
* **Locator Mechanism:** Turns pixel-less empty layers into Unity Locators (empty Transforms) for easy follow-up integration by VFX and programming teams.

### 🛠️ Usage
1. **Photoshop Export:** Open the PSD file, run the plugin, select the layers to export, and generate sliced images and JSON data with one click.
2. **Unity Assembly:** In Unity, open the menu `Tools -> TA UI管线 -> PS 数据生成器`, select the target render pipeline (UGUI or 2D World), and import the JSON file to build the scene instantly.

---

<a id="中文版"></a>
## 🇨🇳 中文版

**自动化 UI/2D 渲染管线工具，一键实现从 Photoshop 到 Unity 的像素级完美还原，支持 UGUI 与 2D 世界双管线。**

### 📖 详细图文教程
本工具的完整开发思路、底层踩坑记录以及动态视频演示，请参考我的 CSDN 深度解析文章：
👉 [【从 0 到 1 打造全自动的 PS 到 Unity UI/2D 渲染管线工具】](https://blog.csdn.net/xukaibo111/article/details/158928888)

### 📌 项目背景
在游戏开发中，UI 界面的还原往往伴随着大量机械性的切图、导出和坐标对齐工作。传统的“美术切图 -> 手动拼图”工作流存在耗时长、易出错、迭代成本高且缺乏性能管控的痛点。
本项目是一套**基于结构化数据的全自动 UI 渲染管线工具**，旨在彻底打通 Photoshop 与 Unity 的协作壁垒，实现一键像素级还原。

### 🚀 核心功能
本工具分为两部分：PS 端的 JSX 数据导出插件，以及 Unity 端的 C# 自动化装配脚本。
* **结构化数据提取：** 利用 ExtendScript 深度遍历 PSD 图层树，精准提取坐标、层级、透明度等属性并导出 JSON。
* **引擎端全自动反序列化：** Unity 一键读取 JSON，自动生成节点结构、换算坐标系并挂载组件。
* **双渲染管线支持：** * **UGUI Canvas 模式：** 自动构建物理基建，严格锁定 Anchor/Pivot，实现 1:1 屏幕空间还原。
  * **2D World (Sprite Renderer) 模式：** 引入 PPU 换算，通过 Sorting Order 实现物理级遮挡同步。
* **自动化性能规约：** 默认剔除不必要的 `Raycast Target`，降低 CPU 射线检测开销。

### 💡 技术亮点
* **克服 PS 底层 API 缺陷：** 植入动态背景层检测机制，解决 ActionManager API 导致的“背景层索引偏移 Bug”。
* **绝对视觉树扫描 (DFS)：** 采用绝对路径追踪与全局视觉 Z-Order 扫描，解决深层复杂嵌套导致的数据降维与重名冲突。
* **渲染层级反转处理：** 解决 PS“画家算法”与 Unity UGUI“深度优先渲染”的概念冲突，通过 LINQ 升序重排与追加法则，确保层级精准对应。
* **Locator (定位器) 机制：** 变废为宝，将无像素的空图层转化为 Unity 中的挂点（Locator），方便特效和程序的后续接入。

### 🛠️ 使用方法
1. **Photoshop 端导出：** 打开 PSD 文件，运行插件，选择需要导出的层级，一键生成散图与 JSON 数据。
2. **Unity 端装配：** 在 Unity 菜单栏打开 `Tools -> TA UI管线 -> PS 数据生成器`，选择目标渲染体系（UGUI 或 2D World），导入 JSON 文件即可瞬间完成场景搭建。
