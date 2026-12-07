import numpy as np
class TemporalStack:
 def __init__(self,models,meta):self.models=models;self.meta=meta
 def predict(self,X):return self.meta.predict(np.column_stack([m.predict(X) for m in self.models]))
