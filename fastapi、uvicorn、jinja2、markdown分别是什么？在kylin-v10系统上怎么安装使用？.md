# 一、四个包分别是做什么的

1. **FastAPI**：Python现代高性能**Web/API开发框架**，基于ASGI，自带参数校验、自动接口文档（`/docs`），适合写后端接口，也可以结合Jinja2做网页。底层依赖Starlette、Pydantic。

2. uvicorn

   ：

   ASGI Web服务器

   ，用来运行FastAPI/Starlette异步应用，相当于把Python服务监听端口对外提供http访问。

   > 关系：**FastAPI写业务代码，uvicorn负责启动、跑这个服务**

3. **Jinja2**：Python最流行的**HTML模板引擎**（Flask同款）。FastAPI可以直接调用，把后端变量填充进html页面，用来做服务端渲染网页。

4. **markdown（python-markdown）**：Python库，**把markdown文本转为HTML**。比如把md文档内容解析成网页，和Jinja2一起用，在页面展示md文档。

# 二、银河麒麟V10（桌面版，apt包管理器）安装步骤

> 注意：麒麟V10自带python3，先确认python3、pip3，推荐用国内清华pip源，国外源在麒麟上很慢。

## 1. 先安装系统基础依赖（apt）

```
sudo apt update
sudo apt install python3 python3-pip python3-dev
```

## 2. pip一次性安装全部包（推荐）

```
# 使用清华源加速
pip3 install fastapi uvicorn jinja2 markdown -i [https://pypi.tuna.tsinghua.edu.cn/simple](https://pypi.tuna.tsinghua.edu.cn/simple)
```

- `fastapi`：web框架
- `uvicorn[standard]` 完整版（支持websocket、热重载，可替换上面uvicorn）

```
pip3 install fastapi "uvicorn[standard]" jinja2 markdown -i [https://pypi.tuna.tsinghua.edu.cn/simple](https://pypi.tuna.tsinghua.edu.cn/simple)
```

> 可选：虚拟环境（麒麟开发建议，避免污染系统python）

```
sudo apt install python3-venv
# 创建项目目录
mkdir fastapi-demo && cd fastapi-demo
python3 -m venv venv
source venv/bin/activate
# 激活虚拟环境后再执行上面pip安装命令
```

# 三、完整示例代码（FastAPI + Jinja2 + Markdown）

目录结构：

```
fastapi-demo/
├── main.py
└── templates/
    └── index.html
```

### main.py

```
from fastapi import FastAPI, Request
from fastapi.templating import Jinja2Templates
import markdown

app = FastAPI()
# 指定jinja模板目录
templates = Jinja2Templates(directory="templates")

# 一段markdown文本
md_text = """
# FastAPI+Jinja2+Markdown演示
- 项目：银河麒麟V10
- uvicorn：ASGI服务器
```python
print("hello kylin")
```

"""

@app.get("/") async def home(request: Request):    # markdown转html    html_content = markdown.markdown(md_text, extensions=['fenced_code'])    return templates.TemplateResponse("index.html", {        "request": request,        "content": html_content    })

```
### templates/index.html
```html
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Kylin FastAPI Demo</title>
</head>
<body>
    <h1>渲染Markdown内容</h1>
    {{ content|safe }}
</body>
</html>
```

## 启动服务（KylinV10终端）

```
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

- 打开浏览器访问：`[http://127.0.0.1:8000](http://127.0.0.1:8000)` 查看渲染后的md页面
- 自动API文档：`[http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)`

# 四、生产环境部署（麒麟V10）

开发模式`--reload`不要上生产，生产推荐 gunicorn + uvicorn worker

```
pip3 install gunicorn -i [https://pypi.tuna.tsinghua.edu.cn/simple](https://pypi.tuna.tsinghua.edu.cn/simple)
# 4个工作进程
gunicorn main:app -w 4 -k uvicorn.workers.UvicornWorker -b 0.0.0.0:8000
```

# 五、常见坑（麒麟V10）

1. pip下载超时：**一定要加 `-i 清华源`**
2. 架构：飞腾/鲲鹏/龙芯，pypi原生包如果缺少，可在虚拟环境编译，或者用wheel包离线安装
3. 防火墙：如果外部访问，需要放行8000端口 `sudo ufw allow 8000/tcp`
4. 权限：监听小于1024端口（如80）需要root，一般不用

# 六、简单角色总结

> FastAPI（写接口/页面逻辑） → uvicorn（运行web服务） Jinja2（html模板） + markdown（md转html文本）→ 渲染网页内容

如果你需要，我可以再给一份**systemd服务配置**，让这个FastAPI项目在麒麟V10开机自启、后台常驻。