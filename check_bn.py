import sys, io, torch
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
ckpt = torch.load(
    r'c:\Users\B SUNIL KUMAR\Downloads\FinalCapstone\model\wildlife_efficientnet_v2s.pth',
    map_location='cpu', weights_only=False
)
print('Checking BN running stats in checkpoint:')
bn0_mean = ckpt['model_state']['classifier.0.running_mean']
bn0_var  = ckpt['model_state']['classifier.0.running_var']
bn4_mean = ckpt['model_state']['classifier.4.running_mean']
bn4_var  = ckpt['model_state']['classifier.4.running_var']

print(f'  BN0 running_mean: min={bn0_mean.min():.4f} max={bn0_mean.max():.4f} mean={bn0_mean.mean():.4f}')
print(f'  BN0 running_var:  min={bn0_var.min():.4f} max={bn0_var.max():.4f} mean={bn0_var.mean():.4f}')
print(f'  BN4 running_mean: min={bn4_mean.min():.4f} max={bn4_mean.max():.4f} mean={bn4_mean.mean():.4f}')
print(f'  BN4 running_var:  min={bn4_var.min():.4f} max={bn4_var.max():.4f} mean={bn4_var.mean():.4f}')
print(f'\nBN0 weight: {ckpt["model_state"]["classifier.0.weight"][:5]}')
print(f'BN0 bias:   {ckpt["model_state"]["classifier.0.bias"][:5]}')
