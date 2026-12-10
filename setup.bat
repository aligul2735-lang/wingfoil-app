@echo off
cd /d "%~dp0"
echo [1/3] Expo kuruluyor...
call npm install expo@latest || goto :err
echo [2/3] Uygulama paketleri kuruluyor...
call npx expo install react react-native react-native-safe-area-context expo-status-bar expo-sqlite expo-document-picker expo-file-system || goto :err
echo [3/3] TypeScript kuruluyor...
call npx expo install typescript @types/react -- --save-dev || goto :err
echo.
echo Kurulum tamam. Baslatmak icin: npx expo start
pause
exit /b 0
:err
echo Kurulum sirasinda hata olustu.
pause
exit /b 1
