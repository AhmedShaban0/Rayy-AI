# Launch Rayy AI Full-Stack Platform (FastAPI Backend + React/Vite Frontend)
Start-Process -NoNewWindow -FilePath "py" -ArgumentList "-3.14", "-m", "uvicorn", "api.main:app", "--host", "127.0.0.1", "--port", "8000"
Start-Sleep -Seconds 2
Set-Location -Path "$PSScriptRoot\web"
npm run dev
