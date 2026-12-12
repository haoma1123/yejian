package com.yejian.reader;

import android.app.Dialog;
import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.text.InputType;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.view.inputmethod.InputMethodManager;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.util.function.Consumer;

final class NoteEditor extends Dialog {
    static final class Palette {
        final int panel, paper, ink, muted, soft, line, accent;

        Palette(int panel, int paper, int ink, int muted, int soft, int line, int accent) {
            this.panel = panel;
            this.paper = paper;
            this.ink = ink;
            this.muted = muted;
            this.soft = soft;
            this.line = line;
            this.accent = accent;
        }
    }

    private final Palette palette;
    private final EditText field;
    private static final int MATCH = LinearLayout.LayoutParams.MATCH_PARENT;
    private static final int WRAP = LinearLayout.LayoutParams.WRAP_CONTENT;

    NoteEditor(Context context, Palette palette, boolean dark, String quote, String note,
            Consumer<String> save) {
        super(context, dark ? android.R.style.Theme_Material_Dialog : android.R.style.Theme_Material_Light_Dialog);
        this.palette = palette;
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        setCanceledOnTouchOutside(false);

        LinearLayout content = new LinearLayout(getContext());
        content.setOrientation(LinearLayout.VERTICAL);
        content.setPadding(dp(18), dp(12), dp(18), dp(16));

        LinearLayout header = new LinearLayout(getContext());
        header.setGravity(Gravity.CENTER_VERTICAL);
        TextView title = label("笔记", 19, palette.ink);
        title.setTypeface(null, Typeface.BOLD);
        if (android.os.Build.VERSION.SDK_INT >= 28) title.setAccessibilityHeading(true);
        header.addView(title, new LinearLayout.LayoutParams(0, WRAP, 1));
        Button close = button("×", false);
        close.setTextSize(24);
        close.setPadding(0, 0, 0, 0);
        close.setMinimumWidth(0);
        close.setContentDescription("关闭笔记");
        close.setOnClickListener(view -> dismiss());
        header.addView(close, new LinearLayout.LayoutParams(dp(44), dp(44)));
        content.addView(header);

        TextView excerpt = label(quote, 14, palette.ink);
        excerpt.setMaxLines(3);
        excerpt.setEllipsize(TextUtils.TruncateAt.END);
        excerpt.setPadding(dp(12), dp(9), dp(12), dp(9));
        excerpt.setBackground(shape(palette.soft, 0, 8));
        addRow(content, excerpt, 5);

        field = new EditText(getContext());
        field.setId(View.generateViewId());
        TextView caption = label("笔记内容", 13, palette.muted);
        caption.setLabelFor(field.getId());
        addRow(content, caption, 14);
        field.setTextSize(15);
        field.setTextColor(palette.ink);
        field.setHintTextColor(palette.muted);
        field.setHint("写下你的想法…");
        field.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE |
            InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
        field.setMinLines(4);
        field.setMaxLines(6);
        field.setGravity(Gravity.TOP | Gravity.START);
        field.setPadding(dp(12), dp(10), dp(12), dp(10));
        field.setBackground(shape(palette.paper, palette.accent, 8));
        field.setOnFocusChangeListener((view, focused) ->
            field.setBackground(shape(palette.paper, focused ? palette.accent : palette.line, 8)));
        field.setText(note);
        field.setSelection(field.length());
        addRow(content, field, 6);

        LinearLayout actions = new LinearLayout(getContext());
        actions.setGravity(Gravity.END | Gravity.CENTER_VERTICAL);
        if (!note.isEmpty()) {
            Button delete = button("删除笔记", false);
            delete.setOnClickListener(view -> { save.accept(""); dismiss(); });
            actions.addView(delete);
            actions.addView(new View(getContext()), new LinearLayout.LayoutParams(0, 1, 1));
        }
        Button submit = button("保存笔记", true);
        submit.setOnClickListener(view -> {
            String text = field.getText().toString().trim();
            if (text.isEmpty()) { field.setError("请输入笔记内容"); return; }
            save.accept(text);
            dismiss();
        });
        actions.addView(submit);
        addRow(content, actions, 13);

        ScrollView scroll = new ScrollView(getContext());
        scroll.setVerticalScrollBarEnabled(false);
        scroll.addView(content);
        setContentView(scroll);

        Window window = getWindow();
        window.setBackgroundDrawable(shape(palette.panel, palette.line, 14));
        window.addFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND);
        window.setDimAmount(.40f);
        window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE |
            WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_VISIBLE);
    }

    @Override public void show() {
        field.requestFocus();
        super.show();
        int availableWidth = getContext().getResources().getDisplayMetrics().widthPixels;
        getWindow().setLayout(Math.min(dp(430), availableWidth - dp(28)), WRAP);
        field.post(() -> {
            if (!isShowing()) return;
            field.requestFocus();
            InputMethodManager keyboard = getContext().getSystemService(InputMethodManager.class);
            if (keyboard != null) keyboard.showSoftInput(field, InputMethodManager.SHOW_IMPLICIT);
        });
    }

    private int dp(int value) {
        return Math.round(value * getContext().getResources().getDisplayMetrics().density);
    }

    private TextView label(String value, int size, int color) {
        TextView view = new TextView(getContext());
        view.setText(value);
        view.setTextSize(size);
        view.setTextColor(color);
        return view;
    }

    private void addRow(LinearLayout content, View child, int margin) {
        LinearLayout.LayoutParams row = new LinearLayout.LayoutParams(MATCH, WRAP);
        row.topMargin = dp(margin);
        content.addView(child, row);
    }

    private Button button(String title, boolean primary) {
        Button button = new Button(getContext());
        button.setText(title);
        button.setTextSize(14);
        button.setTextColor(primary ? 0xfffffdf6 : palette.ink);
        button.setAllCaps(false);
        button.setMinHeight(dp(44));
        button.setMinimumHeight(dp(44));
        button.setPadding(dp(13), 0, dp(13), 0);
        int ripple = primary ? 0x33ffffff : (palette.ink & 0x00ffffff) | 0x19000000;
        button.setBackground(new RippleDrawable(ColorStateList.valueOf(ripple),
            shape(primary ? palette.accent : Color.TRANSPARENT, 0, 9),
            shape(Color.WHITE, 0, 9)));
        button.setStateListAnimator(null);
        return button;
    }

    private GradientDrawable shape(int fill, int border, int radius) {
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(fill);
        shape.setCornerRadius(dp(radius));
        if (border != 0) shape.setStroke(dp(1), border);
        return shape;
    }
}
