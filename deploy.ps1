param([string]$Message = "")
if (-not $Message) { $Message = "update $(Get-Date -Format 'yyyy-MM-dd HH:mm')" }
git add -A
git commit -m $Message
