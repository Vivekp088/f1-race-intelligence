# Install and Run

F1 Race Intelligence is a Python 3.11 **Streamlit web app**, so the browser can run on a different machine from the server.

| Platform | Recommended install | Start app |
| --- | --- | --- |
| macOS | `bash scripts/setup/setup_mac.sh` | `.venv/bin/python -m streamlit run app.py` |
| Windows PowerShell | `powershell -ExecutionPolicy Bypass -File .\scripts\setup\setup_windows.ps1` | `.\.venv\Scripts\python.exe -m streamlit run app.py` |
| Linux | `bash scripts/setup/setup_linux.sh` | `.venv/bin/python -m streamlit run app.py` |
| Docker / Linux VM | `docker compose up --build -d` | Open http://localhost:8501 |

First install [Git](https://git-scm.com), [VS Code](https://code.visualstudio.com) and [uv](https://docs.astral.sh/uv/getting-started/installation/), then clone:

```bash
git clone https://github.com/Vivekp088/f1-race-intelligence.git
cd f1-race-intelligence
```

**Do not publish your API tokens** or open a dashboard that contains session credentials on the public Internet. Use an SSH tunnel to access a headless VM.

Full guide: [Platform support](https://github.com/Vivekp088/f1-race-intelligence/blob/main/docs/platforms.md).

Next: [[How It Works]] · [[Project Status]]
