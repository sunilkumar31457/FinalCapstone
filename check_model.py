import sys, io, torch
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
ckpt = torch.load(
    r'c:\Users\B SUNIL KUMAR\Downloads\FinalCapstone\model\wildlife_efficientnet_v2s.pth',
    map_location='cpu', weights_only=False
)
print('epoch   :', ckpt.get('epoch'))
print('val_acc :', round(ckpt.get('val_acc',0)*100, 2), '%')
print('arch    :', ckpt.get('arch'))
print('\nClassifier keys and shapes:')
for k, v in ckpt['model_state'].items():
    if 'classifier' in k:
        print(f'  {k:30s}: {tuple(v.shape)}')
