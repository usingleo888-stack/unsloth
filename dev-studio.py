#!/usr/bin/env python3
"""Start the Studio development servers from this checkout."""

import os
from pathlib import Path
import signal
import subprocess
import sys
import time


def main() -> int:
    root = Path(__file__).resolve().parent
    studio_home = root / ".studio"
    python = studio_home / "unsloth_studio" / "bin" / "python"
    frontend = root / "studio" / "frontend"
    vite = frontend / "node_modules" / ".bin" / "vite"
    if not all(path.is_file() and os.access(path, os.X_OK) for path in (python, vite)):
        print("找不到项目的 Python 环境或 Vite，请检查源码版安装。", file=sys.stderr)
        return 1

    stop_signal = None

    def request_stop(signum, _frame):
        nonlocal stop_signal
        stop_signal = signum

    signal.signal(signal.SIGINT, request_stop)
    signal.signal(signal.SIGTERM, request_stop)

    processes = []
    try:
        # Vite proxies API requests to port 8888.
        processes.append(
            subprocess.Popen(
                [
                    python,
                    "-m",
                    "uvicorn",
                    "main:app",
                    "--app-dir",
                    "studio/backend",
                    "--host",
                    "127.0.0.1",
                    "--port",
                    "8888",
                    "--reload",
                    "--reload-dir",
                    "studio/backend",
                ],
                cwd=root,
                env={
                    **os.environ,
                    "UNSLOTH_STUDIO_HOME": str(studio_home),
                    "WATCHFILES_FORCE_POLLING": "true",
                },
            )
        )
        processes.append(
            subprocess.Popen(
                [vite, "--host", "127.0.0.1", "--port", "5173", "--strictPort"],
                cwd=frontend,
            )
        )
        print("开发页面：http://127.0.0.1:5173/  按 Ctrl+C 停止两个服务。", flush=True)

        while stop_signal is None:
            for process in processes:
                status = process.poll()
                if status is not None:
                    return 128 - status if status < 0 else status
            time.sleep(0.2)
        return 128 + stop_signal
    except OSError as error:
        print(f"Studio 启动失败：{error}", file=sys.stderr)
        return 1
    finally:
        for process in reversed(processes):
            process.terminate()
        for process in processes:
            process.wait()


if __name__ == "__main__":
    raise SystemExit(main())
