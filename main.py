"""CyberTetris 桌面启动器（pywebview）

使用内置 HTTP 服务器提供文件，确保 ES Modules 正常加载。
直接用 file:// 协议打开时，浏览器会因 CORS 限制阻止 ES Module 加载。
"""

import os
import threading
import http.server
import socketserver
import webview

# 游戏文件所在目录
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PORT = 0  # 自动分配空闲端口


def start_server():
    """启动本地 HTTP 服务器"""
    os.chdir(BASE_DIR)
    handler = http.server.SimpleHTTPRequestHandler
    # 静默日志
    handler.log_message = lambda *args: None
    httpd = socketserver.TCPServer(('127.0.0.1', PORT), handler)
    actual_port = httpd.server_address[1]
    # 在后台运行
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    return actual_port


if __name__ == '__main__':
    port = start_server()
    url = f'http://127.0.0.1:{port}/index.html'

    window = webview.create_window(
        'CyberTetris',
        url,
        width=900,
        height=700,
        resizable=False,
        background_color='#050510'
    )
    webview.start()
