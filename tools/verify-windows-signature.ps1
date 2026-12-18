# Verify an already-built Windows binary. No trust store changes or certificate creation.
param(
  [Parameter(Mandatory=$true)][string]$File,
  [Parameter(Mandatory=$true)][string]$ExpectedPublisher
)
$ErrorActionPreference = 'Stop'
if ([string]::IsNullOrWhiteSpace($ExpectedPublisher)) { throw "Publisher missing" }
if (!(Test-Path -LiteralPath $File -PathType Leaf)) { throw "Missing signed file" }
$sig = Get-AuthenticodeSignature -LiteralPath $File
if ($sig.Status -ne 'Valid' -or !$sig.SignerCertificate) { throw "Invalid Authenticode signature: $($sig.Status)" }
$actual = $sig.SignerCertificate.GetNameInfo([System.Security.Cryptography.X509Certificates.X509NameType]::SimpleName, $false)
if ($actual -cne $ExpectedPublisher) { throw "Unexpected publisher: $actual" }
if (!$sig.TimeStamperCertificate) { throw "Code signing timestamp missing" }
Write-Host "Authenticode valid, timestamp present, expected signer: $actual"
