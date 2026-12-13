<p align="center">
  <img src="public/robot/robot-wave.gif" width="128" alt="DocuMind 机器人挥手打招呼">
</p>

# DocuMind · 文档与网页问答助手

把访谈纪要、项目方案和网页放进同一个资料库，勾选本次要查的内容，用中文提问。DocuMind 会在回答下方列出检索到的原文片段，方便你核对数字、负责人和截止时间。

**[阅读图文介绍 PDF](docs/DocuMind-Guide.pdf)** · [查看示例资料](docs/examples/) · [跟着示例操作](#跟着示例操作) · [本地运行](#本地运行) · [技术实现](#技术实现) · [常见问题](#常见问题)

![DocuMind 深色对话界面，左侧选中两份资料，右侧给出改进建议、验收目标和可展开的原文](docs/images/answer.png)

*图 1 · 资料问答的完整界面。截图使用仓库中的虚构样例，资料解析、向量检索和引用保存经过本地验证。回答正文用预设内容演示，实际措辞取决于你配置的模型。*

## 适合用来做什么

| 手头的资料 | 可以这样问 | 回到原文检查什么 |
| --- | --- | --- |
| 访谈记录与产品方案 | “新用户最常遇到什么问题？首轮改动怎么验收？” | 样本人数、时间条件，以及目标是否已经达成 |
| 会议纪要与任务清单 | “按负责人整理本周待办，未写明期限的单独列出。” | 哪些是决定，哪些只是建议 |
| 课程讲义与复习笔记 | “用讲义中的例子解释这两个概念，再列出它们的区别。” | 定义的适用范围、例子和例外 |
| 接口文档与更新公告 | “新版修改了哪些请求参数？列出旧值和新值。” | 版本号、字段名和生效日期 |

当前版本适合个人使用或在受信任的环境中演示。**资料库和会话没有按用户隔离。** 如果使用云端模型，问题、近期对话及本次检索到的片段会发给配置的模型服务。使用前请确认资料允许这样处理。

## 跟着示例操作

假设你在整理“拾页阅读器”的试用反馈。团队有三份文件，旧草稿和最后确认的清单给出了不同验收标准。下面用一次提问演示如何排除旧版本，并核对答案。

### 1. 导入文件或网页

第一次打开应用，点击 **上传文档** 或 **导入网页**。已有资料时，点击侧栏“我的资料”旁的 **＋**，也可以点击输入框左下角的 **＋**。

| 上传文档 | 导入网页 |
| --- | --- |
| ![文件上传弹窗，可选择或拖入多个文档](docs/images/upload.png) | ![网页导入弹窗，填写单个网页地址](docs/images/web.png) |
| 支持多选或拖放，解析完成后会更新资料列表。 | 粘贴可公开访问的文章地址，点击“导入”。图中地址仅作格式示例。 |

先将以下三份文件保存到本机，再一次性导入。它们都很短，可以在应用内直接对照。

| 样例 | 记录了什么 | 本轮选择 |
| --- | --- | --- |
| [试用访谈纪要.txt](docs/examples/试用访谈纪要.txt) | 12 位新用户的试用情况，其中 7 人未在 30 秒内找到入口 | 勾选 |
| [首轮改进清单.txt](docs/examples/首轮改进清单.txt) | 原型负责人、复测时间和验收目标 | 勾选 |
| [早期方案草稿.txt](docs/examples/早期方案草稿.txt) | 已弃用的入口位置和“1 分钟内至少 6 人”的早期标准 | 取消勾选 |

### 2. 先看提取结果，再选择资料

在桌面端把鼠标移到文件名上，点击眼睛图标。预览窗口展示解析后的文本片段。查看扫描件、表格或幻灯片时，先确认关键数字和段落有没有被提取出来。

![文档预览窗口，展示试用访谈纪要中识别出的完整文本片段](docs/images/preview.png)

新导入的资料默认选中。取消勾选“早期方案草稿”，确认输入框下方显示 **2 份资料**。取消勾选只影响本轮检索范围，文件仍保留在资料库中。

![浅色工作区，只选中试用访谈纪要和首轮改进清单，问题已填入输入框](docs/images/scope.png)

*图 2 · 点击输入框里的资料数量可以回到侧栏调整范围。点击右上角的太阳或月亮图标可以切换主题，浏览器会记住选择。*

### 3. 提问并核对证据

![提问区域，当前模式为资料问答，已选两份资料](docs/images/composer.png)

> 新用户最常遇到什么问题？首轮改动怎么验收？

按 **Enter** 发送，**Shift + Enter** 换行。也可点击“总结要点”“提取依据”或“整理待办”填入问题，修改后再发送。回答会逐步显示，向上滚动可以暂停自动跟随，点击“回到最新回答”继续跟随。

回答结束后，第一条来源默认展开。点击其他文件名可展开对应片段。下面这两条来源分别用于核对计划和事实。

![两条展开的引用原文，展示首轮改进清单和试用访谈纪要](docs/images/sources.png)

| 核对点 | 读完原文可以得出的结论 |
| --- | --- |
| 问题有多普遍？ | 原访谈中，12 人有 7 人未在 30 秒内找到入口。遇到阅读进度问题的 3 人可能与这 7 人重叠，不能直接相加。 |
| 谁负责改动？ | 林舟在周三前交付原型，许宁在周五组织复测。 |
| 是否已经通过验收？ | 目标是另外 10 位新用户中至少 8 人在 30 秒内独立找到入口。资料里没有复测结果，不能据此宣布达标。 |

来源列出了本次检索提供给模型的片段。模型可能没有使用所有片段，也可能误读原文，重要结论仍需逐项核对。只有来源元数据包含页码时，界面才会显示页码。

### 4. 追问或换一个任务

可以继续问“把验收要求写成一份周五可用的检查表”，也可以从“最近对话”重新打开已保存的问答。点击方形停止按钮会中止当前生成。回答出错或中止后，可点“重新回答”。

| 模式 | 使用哪些信息 | 适合的任务 |
| --- | --- | --- |
| **资料问答** | 在所选资料里检索相关片段，结合当前问题和近期对话作答 | 查出处、比对版本、汇总任务 |
| **通用问答** | 跳过资料检索，使用模型已有知识和近期对话，不实时搜索网页 | 改写文字、解释概念、拟定提纲 |

**要严格区分不同版本，建议先新建对话再选资料。** 切换模式或取消勾选不会清空当前会话的历史消息。网页导入同样只保存导入时提取的文本，不会自动追踪网页变化。

## 手机界面与机器人

| 打开资料侧栏 | 阅读回答与出处 | 切换到通用问答 |
| --- | --- | --- |
| ![窄屏抽屉中勾选和预览文件](docs/images/mobile-library.png) | ![手机上阅读回答并展开来源](docs/images/mobile.png) | ![手机上的通用问答模式](docs/images/general.png) |

宽屏对话中，机器人悬浮在输入区左侧。空间不足时，它会缩小到回答标题旁。开启系统的“减少动态效果”后，应用会改用静态头像。

| 进入首页 | 悬浮待机 | 点击打招呼 |
| :---: | :---: | :---: |
| <img src="public/robot/robot-entrance.gif" width="112" alt="挥手登场"> | <img src="public/robot/robot-idle.gif" width="112" alt="悬浮和眨眼"> | <img src="public/robot/robot-wave.gif" width="112" alt="挥手比心"> |
| **聚焦输入框** | **等待首段回答** | **正在输出** |
| <img src="public/robot/robot-listening.gif" width="112" alt="侧耳倾听"> | <img src="public/robot/robot-thinking.gif" width="112" alt="翻书思考"> | <img src="public/robot/robot-responding.gif" width="112" alt="表情屏显示波形"> |
| **完成回答** | **请求失败** | **待机 75 秒** |
| <img src="public/robot/robot-success.gif" width="112" alt="举手庆祝"> | <img src="public/robot/robot-error.gif" width="112" alt="机器人露出困惑表情"> | <img src="public/robot/robot-sleepy.gif" width="112" alt="机器人打盹"> |

[动画生成脚本](scripts/generate_robot_gifs.py)使用 NumPy 和 Pillow 生成透明 GIF。成品已包含在仓库中，启动应用无需重新生成。

## 文件支持范围

| 来源 | 当前提取方式 | 使用建议 |
| --- | --- | --- |
| PDF | pypdf 按页提取文本并合并 | 图片型扫描件需先做 OCR，当前解析器不保留逐页映射 |
| DOCX | python-docx 读取非空段落 | 表格、页眉和图片内文字可能缺失 |
| PPTX | 从幻灯片 XML 中提取文本 | 图表和截图中的信息可能缺失 |
| Markdown、TXT | 按 UTF-8 读取，兼容 BOM | 遇到乱码先转换编码 |
| 网页 | HTTPX 获取 HTML，Beautiful Soup 提取正文文本 | 登录后可见、依赖脚本加载的页面可能无法完整导入 |

选择器也允许旧版 `.doc` 和 `.ppt`，但后端按新版 Office 格式读取。建议先另存为 `.docx` 或 `.pptx`。

## 本地运行

以下命令以 Windows PowerShell 为例，在**项目根目录**执行。截图所用环境为 Node.js 22.19 和 Python 3.14。仓库包含 npm 锁文件，Python 依赖暂未锁定。模型服务需支持 OpenAI 兼容的 Chat Completions 流式接口。

### 1. 准备依赖与本地向量模型

新环境可按下面的方式创建虚拟环境。已有可用的 `venv` 时，跳过创建步骤。

```powershell
npm ci
python -m venv venv
.\venv\Scripts\python.exe -m pip install fastapi uvicorn python-multipart python-dotenv sqlmodel openai httpx beautifulsoup4 pypdf python-docx lxml langchain-text-splitters chromadb numpy onnxruntime tokenizers huggingface-hub
.\venv\Scripts\hf.exe download Xenova/bge-small-zh-v1.5 onnx/model_quantized.onnx tokenizer.json
```

[向量模块](backend/rag/vector_store.py)在导入时就会加载模型，默认递归查找用户目录下的 `.cache/huggingface/hub`。即使只测试通用问答，启动后端也要先备好这两个文件。缓存中有多套同名模型时，要核对实际找到的模型和分词器是否匹配。

### 2. 配置生成模型

如果还没有本地配置，先复制[配置模板](backend/.env.example)。

```powershell
if (-not (Test-Path backend/.env)) {
    Copy-Item backend/.env.example backend/.env
}
```

在 `backend/.env` 中填入同一家服务商的三项配置。下表说明各项用途，模型名称以账号当前可调用的标识为准。

| 配置项 | 用途 |
| --- | --- |
| `OPENAI_API_KEY` | 后端使用的访问密钥，不放进前端或提交到仓库 |
| `OPENAI_BASE_URL` | 兼容接口的基础地址，无需追加 `/chat/completions` |
| `OPENAI_MODEL` | 生成回答的模型标识，与本地 BGE 向量模型分开配置 |

### 3. 启动与验证

在第一个终端启动后端。

```powershell
.\venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

在第二个终端启动前端。

```powershell
npm run dev -- --host 127.0.0.1
```

打开 Vite 输出的本地地址。默认前端地址为 [127.0.0.1:5173](http://127.0.0.1:5173/)，端口占用时以终端为准。可访问 [API 文档](http://127.0.0.1:8000/docs) 和 [资料列表](http://127.0.0.1:8000/api/documents) 检查后端。更换后端端口时，同步调整 [Vite 代理](vite.config.js)。

## 技术实现

DocuMind 使用检索增强生成（RAG）。导入资料时计算文本向量，提问时先检索，再把候选片段交给生成模型。这样可以回看当时提供给模型的内容。

```mermaid
flowchart TD
    A[本地文件或网页] --> B[提取文字与分段]
    B --> C[(SQLite 原文片段)]
    B --> D[BGE 本地编码]
    D --> E[(ChromaDB 向量索引)]
    F[React 提问] --> G{FastAPI 回答模式}
    G -->|资料问答| H[按所选文件检索]
    E --> H
    H -->|相关片段| I[生成模型]
    G -->|通用问答| I
    I -->|流式文本| J[Markdown 回答]
    J --> K[(SQLite 会话与引用快照)]
    H -->|来源片段| K
```

| 步骤 | 代码与行为 |
| --- | --- |
| 解析 | [文件解析器](backend/parsers/document_parser.py)和[网页解析器](backend/parsers/web_scraper.py)提取文本，交给[共享分段器](backend/parsers/chunker.py)。按段落、换行和句子边界切分，目标上限 500 字符，重叠参数为 100 字符。 |
| 入库 | [向量存储](backend/rag/vector_store.py)通过 ONNX Runtime 在 CPU 上运行 BGE。SQLite 保存原文片段与元数据，ChromaDB 保存向量、文本和索引元数据。 |
| 检索 | [问答引擎](backend/rag/engine.py)最多取 5 个候选，保留与最佳余弦距离相差小于 0.15 的片段。这是相对筛选，排名靠前也不保证足以回答问题。 |
| 生成 | [后端入口](backend/main.py)最多读取最近 6 条历史消息。资料问答没有候选片段时直接提示调整范围。通用问答跳过检索。 |
| 显示与回看 | [聊天组件](src/components/ChatArea.jsx)读取流式响应，[Markdown 渲染器](src/components/MarkdownRenderer.jsx)展示表格、代码等内容。正常生成结束后，前端按消息 ID 加载[来源面板](src/components/ReferencePanel.jsx)，重开历史会话时读取已保存的快照。 |

### 接口速查

| 方法与路径 | 用途 |
| --- | --- |
| `POST /api/documents/upload` | 批量上传，表单字段为 `files` |
| `POST /api/documents/scrape` | 提交包含 `url` 的 JSON，导入网页 |
| `GET /api/documents` | 列出可选资料及文件 ID |
| `GET /api/documents/{file_id}/chunks` | 预览该文件的文本片段 |
| `DELETE /api/documents/{file_id}` | 从资料库删除该文件的分段和向量 |
| `POST /api/chat` | 提交问题，返回纯文本流及会话、消息标识 |
| `GET /api/chat/{message_id}/references` | 读取生成当时保存的来源片段 |
| `GET /api/conversations` | 获取最近对话列表 |
| `GET /api/conversations/{session_id}` | 加载历史消息及其引用 |
| `DELETE /api/conversations/{session_id}` | 删除指定会话、消息及来源快照 |

资料问答请求示例。将下面的文件 ID 替换为资料列表返回的实际值。

```json
{
  "message": "新用户最常遇到什么问题？首轮改动怎么验收？",
  "mode": "documents",
  "document_ids": ["file-id-1", "file-id-2"],
  "session_id": null
}
```

`document_ids` 为 `null` 时检索全部资料，空数组表示没有选择资料。通用问答使用 `"mode": "general"`。下一轮传回响应头中的 `X-Session-Id`，用 `X-Message-Id` 在回答结束后查询来源。

### 数据与验证

- [SQLite](backend/database.py) 位于 `data/database/documind.db`，ChromaDB 位于 `data/vector_store/`。两条路径都相对于启动后端的工作目录。迁移时应停服并一起备份。
- 上传时后端会在解析后清理临时文件。请自行保留原始文件。删除文档不会清除历史对话内已保存的摘录，需要时另行删除相应会话。
- 运行以下命令可以检查前端静态规则、生产构建和后端会话逻辑。后端测试用内存数据库和模拟生成器，不调用真实模型。

```powershell
npm run lint
npm run build
.\venv\Scripts\python.exe -m unittest discover -s backend/tests -v
```

## 常见问题

**明明上传成功，为什么问不出答案？** 先点预览，确认原文里有可检索的文字。再检查勾选数量和模式，试着用原文中的专有名词重新提问。

**同名文件更新后怎么导入？** 后端会检查资料库中的同名文件。可以给新版加上版本号后上传，再取消勾选旧版。这样也便于回头对照。

**为什么回答里出现了旧版本的内容？** 资料勾选决定本次检索范围。历史消息仍可能包含之前讨论过的内容。新建对话并只选新版，再核对展开的片段。

**能看到首页，但回答中断怎么办？** 先确认后端接口可以访问，再检查模型地址、密钥和模型标识。修改 `backend/.env` 后重启后端。前端能打开只代表界面服务可用。
