package ru.lorrrem.ard

import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/** Поле ввода — как `.field` в вебе и `ArdTextField` во Flutter: подпись 11 капсом цвета `muted`,
 *  поле 48, радиус 14, заливка `field`, в фокусе — рамка `ink` и кольцо акцента 3 вплотную. */
@Composable
fun ArdTextField(label: String, value: String, onValueChange: (String) -> Unit, modifier: Modifier = Modifier, placeholder: String = "", secure: Boolean = false, enabled: Boolean = true) {
    val t = LocalArdTheme.current
    val source = remember { MutableInteractionSource() }
    val focused by source.collectIsFocusedAsState()
    val shape = RoundedCornerShape(t.radius(ArdTokens.Radius.md))
    Column(modifier.alpha(if (enabled) 1f else .45f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text(label.uppercase(), style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 11.sp, letterSpacing = 1.1.sp))
        BasicTextField(
            value = value, onValueChange = onValueChange, enabled = enabled, singleLine = true,
            interactionSource = source,
            visualTransformation = if (secure) PasswordVisualTransformation() else VisualTransformation.None,
            textStyle = TextStyle(color = t.c(ArdTokens.ink), fontSize = 16.sp),
            cursorBrush = SolidColor(t.c(ArdTokens.ink)),
            modifier = Modifier.fillMaxWidth().height(48.dp)
                .ardFocusRing(t, focused, shape)
                .background(t.c(ArdTokens.field), shape)
                .border(1.dp, if (focused) t.c(ArdTokens.ink) else Color.Transparent, shape),
            decorationBox = { inner ->
                Box(Modifier.padding(horizontal = 14.dp), contentAlignment = Alignment.CenterStart) {
                    if (value.isEmpty() && placeholder.isNotEmpty()) Text(placeholder, style = TextStyle(color = t.c(ArdTokens.muted), fontSize = 16.sp))
                    inner()
                }
            },
        )
    }
}

/** Чип-фильтр — как `.ard-chip--filter` в вебе и `ArdFilterChip` во Flutter: высота 32, радиус 10, кромка `line`;
 *  выбранный — заливка `ctl`, подпись `ctlFg` и галочка. */
@Composable
fun ArdFilterChip(label: String, selected: Boolean, onSelectedChange: (Boolean) -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true) {
    val t = LocalArdTheme.current
    val shape = RoundedCornerShape(t.radius(ArdTokens.Radius.sm))
    val fg = if (selected) t.c(ArdTokens.ctlFg) else t.c(ArdTokens.subtle)
    Box(
        modifier.alpha(if (enabled) 1f else .45f).defaultMinSize(minHeight = 44.dp)
            .toggleable(value = selected, enabled = enabled, role = Role.Checkbox, onValueChange = onSelectedChange),
        contentAlignment = Alignment.Center,
    ) {
        Row(
            Modifier.height(32.dp)
                .background(if (selected) t.c(ArdTokens.ctl) else Color.Transparent, shape)
                .border(1.dp, if (selected) t.c(ArdTokens.ctl) else t.c(ArdTokens.line), shape)
                .padding(start = if (selected) 8.dp else 16.dp, end = 16.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            if (selected) Text("✓", style = TextStyle(color = fg, fontSize = 14.sp, fontWeight = FontWeight.SemiBold))
            Text(label, style = TextStyle(color = fg, fontSize = 13.sp, fontWeight = FontWeight.SemiBold))
        }
    }
}

/** Переключатель — как `.check.switch` в вебе и `ArdSwitch` во Flutter: дорожка 52×32,
 *  выключен — `ink` 14 %, включён — акцент темы; ползунок 26. */
@Composable
fun ArdSwitch(label: String, checked: Boolean, onCheckedChange: (Boolean) -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true) {
    val t = LocalArdTheme.current
    val x by animateDpAsState(if (checked) 22.dp else 2.dp, tween(ArdTokens.Duration.short.toInt()), label = "ardSwitch")
    Row(
        modifier.fillMaxWidth().defaultMinSize(minHeight = 44.dp).alpha(if (enabled) 1f else .55f)
            .toggleable(value = checked, enabled = enabled, role = Role.Switch, onValueChange = onCheckedChange),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(label, style = TextStyle(color = t.c(ArdTokens.ink), fontSize = 14.sp))
        Spacer(Modifier.width(16.dp))
        Spacer(Modifier.weight(1f))
        Box(
            Modifier.size(52.dp, 32.dp)
                .background(if (checked) t.c(t.accent) else t.c(ArdTokens.ink).copy(alpha = .14f), CircleShape)
                .border(1.dp, t.c(ArdTokens.glassCardBorder), CircleShape),
        ) {
            Box(Modifier.offset(x = x, y = 2.dp).size(26.dp).shadow(3.dp, CircleShape).background(Color.White, CircleShape))
        }
    }
}
