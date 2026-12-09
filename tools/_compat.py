"""把旧脚本入口转发到包模块，兼容按文件加载并替换模块全局变量的调用方。"""
from __future__ import annotations

import sys
from importlib import import_module


def forward(target: str, namespace: dict) -> None:
    """直接运行时调用包入口，常规导入时共用同一模块实例。"""
    module = import_module(target)
    name = namespace["__name__"]
    if name == "__main__":
        if hasattr(module, "main"):
            raise SystemExit(module.main())
        return
    if getattr(sys.modules.get(name), "__dict__", None) is namespace:
        namespace["__getattr__"] = module.__getattribute__
        sys.modules[name] = module
        return
    # spec_from_file_location 的调用方可以持有尚未注册的模块并替换其全局变量。
    # 在调用方的命名空间绑定实现，函数才会读到这些替换；源码路径仍用于探针指纹。
    namespace.update(__name__=target, __file__=module.__file__, __package__=module.__package__)
    exec(module.__spec__.loader.get_code(target), namespace)
