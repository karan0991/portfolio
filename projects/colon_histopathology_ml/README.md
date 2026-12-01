# Colon Histopathology Cell Classification Pipeline

End-to-end supervised computer vision project built in PyTorch and scikit-learn to detect cancerous tissue and classify colon cell phenotypes across unseen patients (`CRCHistoPhenotypes` dataset).

## Dataset & Leakage Prevention
- **Binary Task (`isCancerous`):** 20,280 `27x27` RGB tissue patches across 98 patients.
- **Multi-Class Task (`cellType`):** 9,890 `27x27` RGB tissue patches across 4 imbalanced cell classes (60 patients).
- **Splitting Strategy:** Patient-level `GroupShuffleSplit` (`60%` train / `20%` validation / `20%` test) to guarantee patches from the same patient never cross train/eval splits.

## Modeling & Benchmarks
Evaluated classical ML and deep learning baselines on validation and held-out unseen patient test sets:
- Random Forest & PCA (`2,187 -> 100` components, 82% variance) + RBF-SVM
- Custom 3-layer CNN (from scratch)
- CIFAR-10 transfer learning + data augmentation
- **Final Selected Model:** ImageNet-pretrained **ResNet18** (upsampled `27x27 -> 224x224`, `Linear(512, num_classes) -> Dropout(0.3)`, class-weighted `CrossEntropyLoss`, Cosine Annealing LR `0.0003` over 30 epochs)

| Task | Test Macro F1 | Test Accuracy |
| --- | --- | --- |
| `isCancerous` (2-class) | **0.9081** | **92.67%** |
| `cellType` (4-class) | **0.6414** | **70.58%** |

## Contents
- `colon_histopathology_classification.ipynb` — Full data pipeline, preprocessing, training, and evaluation notebook
- `colon_histopathology_report.pdf` — Technical report analyzing experimental methodology, class imbalance trade-offs, and error modes
